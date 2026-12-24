import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { AdminKeyService } from '../admin/admin-key.service';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { AnimalDetail } from './animal-detail';

function animal(id: number, commonName: string, patch: Partial<Animal> = {}): Animal {
  return {
    id,
    commonName,
    scientificName: null,
    family: null,
    taxonomicClass: 'mammal',
    lengthMmMin: null,
    lengthMmMax: null,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    iucnStatus: null,
    habitat: null,
    habitatTypes: [],
    rangeRegion: null,
    dangerLevel: null,
    activityPattern: null,
    skittishness: null,
    handlingOk: null,
    rangeKind: null,
    profile: null,
    thumbnailUrl: null,
    thumbnail: null,
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
    ...patch,
  } as unknown as Animal;
}

describe('AnimalDetail share meta', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function setup(getById: (id: number) => ReturnType<AnimalService['getById']>, id = '2') {
    const service = {
      getById: vi.fn(getById),
      getImages: vi.fn(() => of([])),
    };
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: service },
        {
          provide: AdminKeyService,
          useValue: { key: signal(null), unlocked: signal(false), role: signal('none') },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', id);
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await settle();
    return { fixture, service, settle, meta: TestBed.inject(Meta) };
  }

  it('prefers the stored thumbnail image for the share preview', async () => {
    const { meta } = await setup(() =>
      of(
        animal(2, 'Okapi', {
          thumbnailUrl: 'https://upload.wikimedia.org/okapi.jpg',
          thumbnail: {
            src: '/media/okapi.webp',
            srcset: '/media/okapi.webp 1x',
            width: 800,
            height: 600,
          },
        }),
      ),
    );

    expect(meta.getTag('property="og:image"')?.content).toContain('/media/okapi.webp');
    expect(meta.getTag('property="og:image"')?.content).not.toContain('wikimedia');
    expect(meta.getTag('property="og:image:width"')).toBeNull();
  });

  it('uses the original thumbnail URL when no stored thumbnail image exists', async () => {
    const { meta } = await setup(() =>
      of(
        animal(2, 'Okapi', {
          thumbnailUrl: 'https://upload.wikimedia.org/okapi.jpg',
          thumbnail: null,
        }),
      ),
    );

    expect(meta.getTag('property="og:image"')?.content).toContain(
      'https://upload.wikimedia.org/okapi.jpg',
    );
    expect(meta.getTag('property="og:image:width"')).toBeNull();
  });

  it('updates share tags when the animal id changes', async () => {
    const { fixture, settle, meta } = await setup((id) =>
      of(
        id === 2
          ? animal(2, 'Okapi', { profile: 'A forest giraffe.' })
          : animal(3, 'Kiwi', { profile: 'A flightless bird.' }),
      ),
    );

    expect(document.title).toBe('Okapi · Unusual Animals');
    expect(meta.getTag('property="og:url"')?.content).toContain('/animals/2');

    fixture.componentRef.setInput('id', '3');
    await settle();

    expect(document.title).toBe('Kiwi · Unusual Animals');
    expect(meta.getTag('name="description"')?.content).toBe('A flightless bird.');
    expect(meta.getTag('property="og:title"')?.content).toBe('Kiwi · Unusual Animals');
    expect(meta.getTag('property="og:url"')?.content).toContain('/animals/3');
  });

  it('does not apply share tags from a stale animal response after an id change', async () => {
    const stale = new Subject<Animal>();
    const { fixture, settle, meta } = await setup((id) => {
      if (id === 2) return of(animal(2, 'Okapi', { profile: 'A forest giraffe.' }));
      if (id === 3) return stale;
      return of(animal(4, 'Shoebill', { profile: 'A wetland stork.' }));
    });

    fixture.componentRef.setInput('id', '3');
    await settle();
    fixture.componentRef.setInput('id', '4');
    await settle();
    stale.next(animal(3, 'Kiwi', { profile: 'A flightless bird.' }));
    await settle();

    expect(document.title).toBe('Shoebill · Unusual Animals');
    expect(meta.getTag('property="og:title"')?.content).toBe('Shoebill · Unusual Animals');
    expect(meta.getTag('name="description"')?.content).toBe('A wetland stork.');
    expect(meta.getTag('property="og:url"')?.content).toContain('/animals/4');
  });

  it('restores the site share tags when a later animal cannot be loaded', async () => {
    const { fixture, settle, meta } = await setup((id) =>
      id === 2
        ? of(animal(2, 'Okapi', { profile: 'A forest giraffe.' }))
        : throwError(() => new Error('not found')),
    );

    expect(document.title).toBe('Okapi · Unusual Animals');
    expect(meta.getTag('property="og:url"')?.content).toContain('/animals/2');

    fixture.componentRef.setInput('id', '99');
    await settle();

    expect(document.title).toBe('Unusual Animals');
    expect(meta.getTag('property="og:title"')?.content).toBe('Unusual Animals');
    expect(meta.getTag('name="description"')?.content).not.toBe('A forest giraffe.');
    expect(meta.getTag('property="og:url"')?.content).not.toContain('/animals/2');
    expect(meta.getTag('property="og:image:width"')?.content).toBe('1200');
  });
});
