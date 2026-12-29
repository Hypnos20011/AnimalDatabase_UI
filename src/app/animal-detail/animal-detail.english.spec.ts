import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { signal } from '@angular/core';
import { AnimalDetail } from './animal-detail';
import { AnimalService } from '../shared/animal.service';
import { Animal } from '../animal-model/animal.model';
import { AnimalImage } from '../animal-model/animal-image.model';
import { AdminKeyService } from '../admin/admin-key.service';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { BackToOriginService } from '../shared/back-to-origin.service';

const okapi = {
  id: 2,
  commonName: 'Okapi',
  scientificName: 'Okapia johnstoni',
  family: 'Giraffidae',
  taxonomicClass: 'mammal',
  lengthMmMin: 1800,
  lengthMmMax: 2500,
  wingspanMmMin: null,
  wingspanMmMax: null,
  heightMmMin: 1400,
  heightMmMax: 1700,
  weightGramsMin: 200000,
  weightGramsMax: 350000,
  lifespanMonthsMin: 240,
  lifespanMonthsMax: 360,
  iucnStatus: 'endangered',
  iucnTaxonId: null,
  habitat: 'Dense rainforest',
  habitatTypes: ['forest'],
  rangeRegion: 'Congo',
  dangerLevel: null,
  activityPattern: null,
  skittishness: null,
  handlingOk: null,
  rangeKind: null,
  profile: 'A shy forest giraffe. Fun fact: It cleans its ears with its tongue.',
  thumbnailUrl: null,
  createdAt: '2026-10-08T10:00:00',
  updatedAt: '2026-10-08T10:00:00',
} as Animal;

const pictures = [
  {
    id: 1,
    animalId: 2,
    url: 'https://example.org/a.jpg',
    caption: null,
    attribution: 'Photo credit',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
  },
  {
    id: 2,
    animalId: 2,
    url: 'https://example.org/b.jpg',
    caption: null,
    attribution: null,
    sourcePageUrl: null,
  },
] as unknown as AnimalImage[];

const measurementLabels = [
  'Body length',
  'Wingspan',
  'Leg span',
  'Shoulder height',
  'Weight',
  'Lifespan',
];

describe('AnimalDetail English UI', () => {
  beforeAll(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.removeAttribute('open');
        this.dispatchEvent(new Event('close'));
      },
    });
  });

  beforeEach(() => localStorage.clear());

  afterEach(() => localStorage.clear());

  async function render(
    options: {
      animal?: Animal;
      images?: AnimalImage[];
      failStatus?: number;
      unlocked?: boolean;
    } = {},
  ) {
    const service = {
      getById: vi.fn(() =>
        options.failStatus !== undefined
          ? throwError(() => new HttpErrorResponse({ status: options.failStatus }))
          : of(options.animal ?? okapi),
      ),
      getImages: vi.fn(() => of(options.images ?? [])),
      delete: vi.fn(() => of(undefined)),
    };
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: service },
        {
          provide: AdminKeyService,
          useValue: {
            key: signal(options.unlocked ? 'key' : null),
            unlocked: signal(options.unlocked ?? false),
            role: signal(options.unlocked ? 'admin' : 'none'),
          },
        },
        { provide: AnimalCatalogService, useValue: { publicAnimals: vi.fn(() => of([])) } },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const text = (selector: string) => element.querySelector(selector)?.textContent?.trim() ?? '';
    const labels = () =>
      Array.from(element.querySelectorAll('dt')).map((dt) => dt.textContent!.trim());
    const openDetails = () => {
      element.querySelector<HTMLButtonElement>('.more')!.click();
      fixture.detectChanges();
    };
    return { fixture, element, text, labels, openDetails, service };
  }

  it('shows English labels by default', async () => {
    const { labels, text } = await render();
    expect(labels()).toEqual([
      'IUCN status',
      'Body length',
      'Shoulder height',
      'Weight',
      'Lifespan',
      'Habitat',
    ]);
    expect(text('.more')).toBe('More details');
    expect(text('.back')).toBe('Back to home');
  });

  it('labels the animal fact as Did you know?', async () => {
    const { text } = await render();

    expect(text('.fun-fact-label')).toBe('Did you know?');
  });

  it('uses the English label for every back destination', async () => {
    const { fixture, text } = await render();
    const origin = TestBed.inject(BackToOriginService).origin;
    const destinations = [
      ['/', 'Back to home'],
      ['/animals', 'Back to list'],
      ['/collections/at-risk', 'Back to Most at risk'],
      ['/collections/tiny', 'Back to Tiny ones'],
      ['/collections/longest', 'Back to Living the longest'],
      ['/quiz', 'Back to the quiz'],
      ['/compare', 'Back to compare'],
      ['/unknown', 'Back'],
    ];
    for (const [path, label] of destinations) {
      origin.set(path);
      fixture.detectChanges();
      expect(text('.back')).toBe(label);
    }
  });

  it('shows English action labels and toggles the favorite state', async () => {
    const { fixture, element } = await render({
      animal: { ...okapi, sourceUrl: 'https://en.wikipedia.org/wiki/Okapi' },
      images: pictures,
    });
    const favoriteButton = element.querySelector<HTMLButtonElement>('.favorite-toggle')!;
    expect(element.querySelector('.compare-toggle')?.textContent).toContain('Compare');
    expect(element.querySelector('.share-toggle')?.textContent).toContain('Share');
    expect(element.querySelector('.source')?.textContent).toContain('Source');
    expect(favoriteButton.textContent).toContain('Favorite');
    expect(element.querySelector('.thumbnail-strip')?.getAttribute('aria-label')).toBe(
      'All photos',
    );
    favoriteButton.click();
    fixture.detectChanges();
    expect(favoriteButton.textContent).toContain('Saved');
  });

  it('links IUCN status to the taxon page with its English accessible label', async () => {
    const { element } = await render({ animal: { ...okapi, iucnTaxonId: 22697583 } });
    const link = element.querySelector('.facts .fact .status') as HTMLAnchorElement;
    expect(link.href).toBe('https://www.iucnredlist.org/species/22697583');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
    expect(link.getAttribute('aria-label')).toBe('IUCN Red List page');
  });

  it('shows not evaluated without a Red List link when there is no taxon ID', async () => {
    const { element } = await render({
      animal: { ...okapi, iucnStatus: 'not evaluated', iucnTaxonId: null },
    });
    const status = element.querySelector('.facts .fact .status')!;
    expect(status.textContent?.trim()).toBe('Not evaluated');
    expect(status.getAttribute('data-status')).toBe('not evaluated');
    expect(status.closest('a')).toBeNull();
  });

  it('hides empty key-holder measurements', async () => {
    const { element } = await render({
      animal: { ...okapi, lengthMmMin: null, lengthMmMax: null },
      unlocked: true,
    });
    const fact = Array.from(element.querySelectorAll('.stats-grid .fact')).find(
      (item) => item.querySelector('dt')?.textContent?.trim() === 'Body length',
    );
    expect(fact).toBeUndefined();
  });

  it('shows the English gallery labels and photo position', async () => {
    const { element } = await render({ images: pictures });
    expect(element.querySelector('.hero')!.getAttribute('aria-label')).toBe('Photos');
    expect(element.querySelector('.gallery-arrow.previous')!.getAttribute('aria-label')).toBe(
      'Previous photo',
    );
    expect(element.querySelector('.gallery-arrow.next')!.getAttribute('aria-label')).toBe(
      'Next photo',
    );
    expect(element.querySelector('.gallery-counter')!.textContent!.trim()).toBe('1 / 2');
    expect(element.querySelector('.gallery-counter')!.getAttribute('aria-label')).toBe(
      'Photo 1 of 2',
    );
    expect(element.querySelector('.image-credit')?.textContent).toContain('Credit:');
  });

  it('shows the English no-photo placeholder', async () => {
    const { element } = await render();
    expect(element.querySelector('app-no-photo-placeholder')?.textContent?.trim()).toBe(
      'No photo known yet',
    );
  });

  it('shows the English not-found state and home destination', async () => {
    const { text } = await render({ failStatus: 404 });
    expect(text('.state-message')).toBe('Animal not found.');
    expect(text('.back')).toBe('Back to home');
  });

  it.each([0, 429, 500, 503])(
    'offers to try again instead of claiming the animal is missing on status %i',
    async (failStatus) => {
      const { element, text } = await render({ failStatus });
      expect(text('.state-message p')).toBe('Could not load this animal. Please try again.');
      expect(text('.state-message button')).toBe('Try again');
      expect(element.textContent).not.toContain('Animal not found.');
    },
  );

  it('shows English class, status and habitat labels', async () => {
    const { text, element, openDetails } = await render();
    expect(text('.status')).toBe('Endangered');
    expect(text('.habitat-chip')).toBe('Forest');
    openDetails();
    const values = Array.from(element.querySelectorAll('.extra dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('Mammal');
    expect(values).not.toContain('Wild');
    expect(element.textContent).not.toContain('Domesticated');
  });

  it('shows stored Unknown measurements and omits unrecognized IUCN statuses', async () => {
    const invalidStatus = {
      ...okapi,
      lengthMmMin: null,
      lengthMmMax: null,
      iucnStatus: 'unknown',
      unknownFacts: ['length'],
    } as Animal;
    const { element, openDetails } = await render({ animal: invalidStatus });
    openDetails();

    const bodyLength = Array.from(element.querySelectorAll('.fact.stat')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Body length',
    );
    expect(bodyLength?.querySelector('dd')?.textContent?.trim()).toBe('Unknown');
    expect(bodyLength?.classList.contains('is-empty')).toBe(true);
    expect(
      Array.from(element.querySelectorAll('.fact')).find(
        (fact) => fact.querySelector('dt')?.textContent?.trim() === 'IUCN status',
      ),
    ).toBeUndefined();
  });

  it('shows the facts grid when its only measurement is marked Unknown', async () => {
    const sparse = {
      ...okapi,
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
      habitatTypes: [],
      unknownFacts: ['weight'],
    } as Animal;
    const { element, labels, openDetails } = await render({ animal: sparse });
    openDetails();
    expect(labels().filter((label) => measurementLabels.includes(label))).toEqual(['Weight']);
    expect(element.querySelector('.stats-grid')).not.toBeNull();
    const weightFact = Array.from(element.querySelectorAll('.fact.stat')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Weight',
    );
    expect(weightFact?.querySelector('dd')?.textContent?.trim()).toBe('Unknown');
  });

  it('hides empty measurements even when the admin details are unlocked', async () => {
    const sparse = {
      ...okapi,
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
      habitatTypes: [],
      unknownFacts: ['weight'],
    } as Animal;
    const { element, labels, openDetails } = await render({ animal: sparse, unlocked: true });
    openDetails();

    expect(labels().filter((label) => measurementLabels.includes(label))).toEqual(['Weight']);
    const weightFact = Array.from(element.querySelectorAll('.fact.stat')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Weight',
    );
    expect(weightFact?.querySelector('dd')?.textContent?.trim()).toBe('Unknown');
    expect(labels()).not.toContain('Shoulder height');
  });

  it('renders habitat types in stored order', async () => {
    const { element } = await render({
      animal: { ...okapi, habitatTypes: ['ocean', 'freshwater'] },
    });
    const habitatFact = Array.from(element.querySelectorAll('.facts .fact')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Habitat',
    );
    const habitatList = habitatFact!.querySelector('ul.habitat-chips');
    expect(habitatList).not.toBeNull();
    expect(habitatList!.textContent).not.toContain(',');
    expect(habitatList!.querySelectorAll('li')).toHaveLength(2);
    expect(
      Array.from(habitatList!.querySelectorAll('.habitat-chip')).map((chip) =>
        chip.textContent!.trim(),
      ),
    ).toEqual(['Ocean', 'Freshwater']);
  });

  it('shows English extra details and formats the updated date', async () => {
    const updated = { ...okapi, updatedAt: '2026-10-20T10:00:00' } as Animal;
    const { element, openDetails } = await render({ animal: updated });
    openDetails();
    const facts = Array.from(element.querySelectorAll('.extra .fact'));
    expect(facts.map((fact) => fact.querySelector('dt')?.textContent?.trim())).toEqual([
      'Family',
      'Class',
      'Last updated',
      'Range',
    ]);
    expect(
      facts
        .find((fact) => fact.querySelector('dt')?.textContent?.trim() === 'Last updated')
        ?.querySelector('dd')
        ?.textContent?.trim(),
    ).toBe('October 20, 2026');
  });

  it('shows a wingspan fact when present and hides it when absent', async () => {
    const withSpan = await render({
      animal: { ...okapi, wingspanMmMin: 2250, wingspanMmMax: 2870 },
    });
    withSpan.openDetails();
    const fact = Array.from(withSpan.element.querySelectorAll('.facts .fact')).find(
      (item) => item.querySelector('dt')?.textContent?.trim() === 'Wingspan',
    );
    expect(fact?.querySelector('dd')?.textContent?.trim()).toBe('2.25–2.87 m');
    TestBed.resetTestingModule();
    const withoutSpan = await render();
    withoutSpan.openDetails();
    const labels = Array.from(withoutSpan.element.querySelectorAll('.facts dt')).map((dt) =>
      dt.textContent?.trim(),
    );
    expect(labels).not.toContain('Wingspan');
  });

  it('shows leg span for an invertebrate with the English measurement', async () => {
    const { element, openDetails } = await render({
      animal: {
        ...okapi,
        taxonomicClass: 'invertebrate',
        legSpanMmMin: null,
        legSpanMmMax: 300,
      },
    });
    openDetails();
    const fact = Array.from(element.querySelectorAll('.facts .fact')).find(
      (item) => item.querySelector('dt')?.textContent?.trim() === 'Leg span',
    );
    expect(fact?.querySelector('dd')?.textContent?.trim()).toBe('up to 30 cm');
  });

  it('hides an empty lifespan for visitors without an Unknown fallback', async () => {
    const { element } = await render({
      animal: { ...okapi, lifespanMonthsMin: null, lifespanMonthsMax: null },
    });
    const labels = Array.from(element.querySelectorAll('.stats-grid dt')).map((dt) =>
      dt.textContent!.trim(),
    );
    const stats = element.querySelector('.stats-grid')?.textContent ?? '';
    expect(labels).not.toContain('Lifespan');
    expect(stats).not.toContain('Unknown');
  });

  it('formats one-sided, month and range measurements in English', async () => {
    const { element, openDetails } = await render({
      animal: {
        ...okapi,
        weightGramsMin: 2000,
        weightGramsMax: null,
        lifespanMonthsMin: 1,
        lifespanMonthsMax: 1,
      },
    });
    openDetails();
    const values = Array.from(element.querySelectorAll('.facts dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('at least 2 kg');
    expect(values).toContain('1 month');
    expect(values).toContain('1.8–2.5 m');
  });

  it('formats small canonical measurements and preserves fractional values', async () => {
    const { element, openDetails } = await render({
      animal: {
        ...okapi,
        lengthMmMin: 1.25,
        lengthMmMax: 2.5,
        heightMmMin: null,
        heightMmMax: 25,
        weightGramsMin: 0.5,
        weightGramsMax: 1.25,
        lifespanMonthsMin: null,
        lifespanMonthsMax: 1,
      },
    });
    openDetails();
    const values = Array.from(element.querySelectorAll('.facts dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toEqual(
      expect.arrayContaining(['1.25–2.5 mm', 'up to 2.5 cm', '0.5–1.25 g', 'up to 1 month']),
    );
  });

  it('displays zero and fractional years without rounding them away', async () => {
    const { element } = await render({
      animal: {
        ...okapi,
        weightGramsMin: 0,
        weightGramsMax: 0,
        lifespanMonthsMin: 30,
        lifespanMonthsMax: 30,
      },
    });
    const values = Array.from(element.querySelectorAll('.facts dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('0 g');
    expect(values).toContain('2.5 years');
  });

  it('hides all empty measurements from visitors', async () => {
    const { element, openDetails } = await render({
      animal: {
        ...okapi,
        lengthMmMin: null,
        lengthMmMax: null,
        heightMmMin: null,
        heightMmMax: null,
        weightGramsMin: null,
        weightGramsMax: null,
        lifespanMonthsMin: null,
        lifespanMonthsMax: null,
      },
    });
    openDetails();
    const labels = Array.from(element.querySelectorAll('dt')).map((dt) => dt.textContent!.trim());
    expect(labels).not.toContain('Weight');
    expect(labels).not.toContain('Body length');
    expect(labels).not.toContain('Shoulder height');
    expect(labels).not.toContain('Lifespan');
    expect(element.querySelector('.stats-grid')!.textContent).not.toContain('Unknown');
  });

  it('puts the label before the value in every fact', async () => {
    const { element, openDetails } = await render();
    openDetails();
    const facts = Array.from(element.querySelectorAll('.fact'));
    expect(facts.length).toBeGreaterThan(6);
    for (const fact of facts) {
      expect(fact.firstElementChild!.tagName).toBe('DT');
      expect(fact.lastElementChild!.tagName).toBe('DD');
    }
  });

  it('shows the class label before the class value', async () => {
    const { element, openDetails } = await render();
    openDetails();
    const classFact = Array.from(element.querySelectorAll('.extra .fact')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Class',
    )!;
    expect(classFact.firstElementChild!.textContent!.trim()).toBe('Class');
    expect(classFact.lastElementChild!.textContent!.trim()).toBe('Mammal');
  });

  it('opens the lightbox with English labels', async () => {
    const { fixture, element } = await render({ images: pictures });
    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    fixture.detectChanges();
    const dialog = element.querySelector<HTMLDialogElement>('.lightbox')!;
    expect(dialog.getAttribute('aria-label')).toBe('View photo');
    expect(element.querySelector('.hero-image-button')?.getAttribute('aria-label')).toBe(
      'Enlarge photo',
    );
    expect(element.querySelector('.lightbox-close')?.getAttribute('aria-label')).toBe('Close');
    expect(element.querySelector('.lightbox-zoom[aria-label="Zoom in"]')).not.toBeNull();
    expect(element.querySelector('.lightbox-zoom[aria-label="Zoom out"]')).not.toBeNull();
    expect(element.querySelector('.lightbox-zoom-reset')?.getAttribute('aria-label')).toBe(
      'Reset zoom',
    );
  });
});
