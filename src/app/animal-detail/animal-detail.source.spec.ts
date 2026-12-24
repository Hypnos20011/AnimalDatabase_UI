import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { AnimalDetail } from './animal-detail';
import { AnimalService } from '../shared/animal.service';
import { AdminKeyService } from '../admin/admin-key.service';
import { Animal } from '../animal-model/animal.model';

const base = {
  id: 2,
  commonName: 'Okapi',
  scientificName: null,
  family: null,
  taxonomicClass: null,
  lengthMmMin: null,
  lengthMmMax: null,
  wingspanMmMin: null,
  wingspanMmMax: null,
  legSpanMmMin: null,
  legSpanMmMax: null,
  heightMmMin: null,
  heightMmMax: null,
  weightGramsMin: null,
  weightGramsMax: null,
  lifespanMonthsMin: null,
  lifespanMonthsMax: null,
  iucnStatus: null,
  iucnTaxonId: null,
  habitat: null,
  habitatTypes: [],
  rangeRegion: null,
  dangerLevel: null,
  activityPattern: null,
  skittishness: null,
  handlingOk: null,
  rangeKind: null,
  profile: null,
  sourceUrl: null,
  thumbnailUrl: null,
  thumbnail: null,
  status: 'approved',
  submittedBy: 'admin',
  reviewedAt: null,
  reviewNote: null,
  createdAt: '2026-10-08T10:00:00',
  updatedAt: '2026-10-08T10:00:00',
} satisfies Animal;

describe('AnimalDetail source link', () => {
  async function render(sourceUrl: string | null) {
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        {
          provide: AnimalService,
          useValue: {
            getById: vi.fn(() => of({ ...base, sourceUrl })),
            getImages: vi.fn(() => of([])),
          },
        },
        {
          provide: AdminKeyService,
          useValue: { key: signal(null), unlocked: signal(false), role: signal('none') },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows an English source link that opens safely in a new tab', async () => {
    const el = await render('https://en.wikipedia.org/wiki/Okapi');
    const link = el.querySelector('.detail-actions a.source') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('https://en.wikipedia.org/wiki/Okapi');
    expect(link.textContent?.trim()).toBe('Source');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });

  it('hides the link when there is no source', async () => {
    expect((await render(null)).querySelector('.detail-actions a.source')).toBeNull();
  });

  it('hides the link when the source is empty', async () => {
    expect((await render('')).querySelector('.detail-actions a.source')).toBeNull();
  });
});

describe('AnimalDetail create response state', () => {
  it('renders the saved IUCN source fields without refetching stale data', async () => {
    const returnedAnimal = {
      ...base,
      iucnStatus: 'endangered',
      iucnStatusSource: 'iucn-red-list',
      iucnAssessmentYear: 2022,
      iucnRedListVersion: '2026-2',
    } satisfies Animal;
    const getById = vi.fn(() => of({ ...base, iucnStatus: 'least concern' }));

    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter(
          [{ path: 'animals/:id', component: AnimalDetail }],
          withComponentInputBinding(),
        ),
        {
          provide: AnimalService,
          useValue: { getById, getImages: vi.fn(() => of([])) },
        },
        {
          provide: AdminKeyService,
          useValue: { key: signal(null), unlocked: signal(false), role: signal('none') },
        },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await TestBed.inject(Router).navigateByUrl('/animals/2', { state: { animal: returnedAnimal } });
    harness.fixture.detectChanges();
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();

    expect(getById).not.toHaveBeenCalled();
    expect(
      harness.routeNativeElement
        ?.querySelector('.fact-source')
        ?.textContent?.replace(/\s+/g, ' ')
        .trim(),
    ).toBe('Source: IUCN Red List (2026-2), assessed 2022');
  });

  it('refetches the animal when the admin key changes after using navigation state', async () => {
    const pendingAnimal = {
      ...base,
      commonName: 'Pending okapi',
      status: 'pending',
    } satisfies Animal;
    const publicAnimal = { ...base, commonName: 'Okapi', status: 'approved' } satisfies Animal;
    const getById = vi.fn(() => of(publicAnimal));
    const key = signal<string | null>('first');

    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter(
          [{ path: 'animals/:id', component: AnimalDetail }],
          withComponentInputBinding(),
        ),
        {
          provide: AnimalService,
          useValue: { getById, getImages: vi.fn(() => of([])) },
        },
        {
          provide: AdminKeyService,
          useValue: { key, unlocked: signal(true), role: signal('admin') },
        },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await TestBed.inject(Router).navigateByUrl('/animals/2', { state: { animal: pendingAnimal } });
    harness.fixture.detectChanges();
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();

    expect(getById).not.toHaveBeenCalled();
    expect(harness.routeNativeElement?.querySelector('h2')?.textContent).toContain('Pending okapi');

    key.set(null);
    harness.fixture.detectChanges();
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();

    expect(getById).toHaveBeenCalledWith(2);
    expect(harness.routeNativeElement?.querySelector('h2')?.textContent).toContain('Okapi');
    expect(harness.routeNativeElement?.textContent).not.toContain('Pending okapi');
  });
});
