import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';
import { COMPARE_STORAGE, CompareService } from '../compare/compare.service';

function animal(id: number, commonName: string): Animal {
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
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
  } as unknown as Animal;
}

const animals = [animal(1, 'Okapi'), animal(2, 'Axolotl'), animal(3, 'Tapir')];

describe('AnimalsList compare', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function setup(seed?: { id: number; commonName: string }[], rows: Animal[] = animals) {
    if (seed) localStorage.setItem(COMPARE_STORAGE, JSON.stringify(seed));
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(rows)) } },
        {
          provide: SearchService,
          useValue: { getTop: vi.fn(() => of([])), record: vi.fn(() => of(undefined)) },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const tray = () => element.querySelector<HTMLElement>('section.compare-tray');
    const links = () =>
      Array.from(element.querySelectorAll<HTMLAnchorElement>('a.compare-tray-item')).map(
        (link) => ({
          text: link.textContent!.trim(),
          href: link.getAttribute('href'),
        }),
      );
    const click = (button: HTMLElement) => {
      button.click();
      fixture.detectChanges();
    };
    return {
      fixture,
      element,
      tray,
      links,
      click,
      compare: TestBed.inject(CompareService),
    };
  }

  it('shows existing compare selections and links to the comparison page', async () => {
    const { tray, links } = await setup([
      { id: 1, commonName: 'Okapi' },
      { id: 2, commonName: 'Axolotl' },
    ]);

    expect(links()).toEqual([
      { text: 'Okapi', href: '/animals/1' },
      { text: 'Axolotl', href: '/animals/2' },
    ]);
    expect(tray()!.querySelector('a.btn-primary')?.getAttribute('href')).toBe('/compare');
  });

  it('keeps compare-tray slots aligned with missing and failed thumbnails', async () => {
    const rows = animals.map((item, index) => ({
      ...item,
      thumbnailUrl: index === 0 ? 'https://example.test/okapi.jpg' : null,
    }));
    const { fixture, tray } = await setup(
      [
        { id: 1, commonName: 'Okapi' },
        { id: 2, commonName: 'Axolotl' },
      ],
      rows,
    );
    const thumbnails = () => tray()!.querySelectorAll('app-no-photo-placeholder');

    expect(thumbnails()).toHaveLength(1);
    tray()!.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(tray()!.querySelector('img')).toBeNull();
    expect(thumbnails()).toHaveLength(2);
  });

  it('falls back from a failed self-hosted tray photo before hiding it', async () => {
    const rows = animals.map((item, index) =>
      index === 0
        ? {
            ...item,
            thumbnailUrl: 'https://example.test/okapi.jpg',
            thumbnail: {
              src: '/media/okapi.webp',
              srcset: '/media/okapi.webp 1x',
              width: 800,
              height: 600,
            },
          }
        : item,
    );
    const { fixture, tray } = await setup([{ id: 1, commonName: 'Okapi' }], rows);
    const image = () => tray()!.querySelector('img')!;

    expect(image().getAttribute('src')).toBe('/media/okapi.webp');
    image().dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(image().getAttribute('src')).toBe('https://example.test/okapi.jpg');
    image().dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(tray()!.querySelector('img')).toBeNull();
    expect(tray()!.querySelector('app-no-photo-placeholder')).not.toBeNull();
  });

  it('clears the selection from the strip', async () => {
    const { tray, click, compare } = await setup([
      { id: 1, commonName: 'Okapi' },
      { id: 2, commonName: 'Axolotl' },
    ]);

    click(tray()!.querySelector<HTMLButtonElement>('.compare-tray-actions button')!);

    expect(compare.selection()).toEqual([]);
    expect(tray()).toBeNull();
  });

  it('removes an animal directly from the compare tray', async () => {
    const { tray, click, compare, links } = await setup([
      { id: 1, commonName: 'Okapi' },
      { id: 2, commonName: 'Axolotl' },
    ]);

    click(tray()!.querySelector<HTMLButtonElement>('.compare-tray-remove')!);

    expect(compare.ids()).toEqual([2]);
    expect(links()).toEqual([{ text: 'Axolotl', href: '/animals/2' }]);
  });

  it('hides Compare now when a stored selection is missing from the catalog', async () => {
    const { tray, links, compare } = await setup([
      { id: 1, commonName: 'Okapi' },
      { id: 99, commonName: 'Deleted animal' },
    ]);

    expect(compare.ids()).toEqual([1, 99]);
    expect(links()).toEqual([{ text: 'Okapi', href: '/animals/1' }]);
    expect(tray()!.querySelector('a.btn-primary')).toBeNull();
    expect(tray()!.textContent).not.toContain('Deleted animal');
  });
});
