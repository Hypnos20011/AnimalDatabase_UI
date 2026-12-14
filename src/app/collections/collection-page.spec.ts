import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import {
  provideRouter,
  NavigationEnd,
  Router,
  RouterOutlet,
  Scroll,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { ScrollPositionService } from '../shared/scroll-position.service';
import { CollectionPage } from './collection-page';

function animal(id: number, patch: Partial<Animal> = {}): Animal {
  return {
    id,
    commonName: `Animal ${id}`,
    scientificName: null,
    lengthMmMin: null,
    lengthMmMax: null,
    wingspanMmMin: null,
    wingspanMmMax: null,
    legSpanMmMin: null,
    legSpanMmMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    iucnStatus: null,
    thumbnailUrl: null,
    status: 'approved',
    ...patch,
  } as unknown as Animal;
}

const animals = [
  animal(1, {
    commonName: 'Tiny frog',
    scientificName: 'Frogus minimus',
    lengthMmMax: 100,
    lifespanMonthsMax: 360,
    iucnStatus: 'endangered',
    thumbnailUrl: 'https://example.test/tiny-frog.jpg',
  }),
  animal(2, {
    commonName: 'Pocket bird',
    lengthMmMin: 150,
    lifespanMonthsMin: 600,
    iucnStatus: 'critically endangered',
  }),
  animal(3, {
    commonName: 'Long animal',
    lengthMmMax: 151,
    lifespanMonthsMax: 359,
    iucnStatus: 'vulnerable',
  }),
  animal(4, {
    commonName: 'Ordinary animal',
    lengthMmMax: 200,
    legSpanMmMax: 100,
    lifespanMonthsMax: 240,
    iucnStatus: 'least concern',
  }),
  animal(5, {
    commonName: 'Privet hawk moth',
    wingspanMmMin: 90,
    wingspanMmMax: 120,
  }),
];

@Component({ selector: 'test-collection-home', standalone: true, template: '' })
class CollectionHomeStub {}

@Component({ selector: 'test-collection-animal-detail', standalone: true, template: '' })
class CollectionAnimalDetailStub {}

describe('CollectionPage', () => {
  const originalScrollTo = window.scrollTo;
  let scrollTo: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    setScrollY(0);
  });

  afterEach(() => {
    window.scrollTo = originalScrollTo;
    setScrollY(0);
  });

  function setScrollY(value: number): void {
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value });
  }

  function emitScrollEvent(router: Router): void {
    const scrollEvent = new Scroll(new NavigationEnd(1, '/', '/'), null, null);
    (router.events as unknown as Subject<Scroll>).next(scrollEvent);
  }

  async function waitForAnimationFrame(): Promise<void> {
    await new Promise<void>((resolve) => {
      if (typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(() => resolve());
      } else {
        setTimeout(resolve, 0);
      }
    });
  }

  async function mount(
    theme: string,
    publicAnimals: () => Observable<Animal[]> = () => of(animals),
  ) {
    const catalog = { publicAnimals: vi.fn(publicAnimals) };
    TestBed.configureTestingModule({
      imports: [CollectionPage],
      providers: [provideRouter([]), { provide: AnimalCatalogService, useValue: catalog }],
    });
    const fixture = TestBed.createComponent(CollectionPage);
    fixture.componentRef.setInput('theme', theme);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement, catalog };
  }

  async function mountWithRouter(publicAnimals: () => Observable<Animal[]> = () => of(animals)) {
    const catalog = { publicAnimals: vi.fn(publicAnimals) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: '', component: CollectionHomeStub },
            { path: 'collections/:theme', component: CollectionPage },
            { path: 'animals/:id', component: CollectionAnimalDetailStub },
          ],
          withComponentInputBinding(),
          withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
        ),
        { provide: AnimalCatalogService, useValue: catalog },
      ],
    });
    const harness = await RouterTestingHarness.create('/');
    const fixture = harness.fixture;
    const router = TestBed.inject(Router);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, router, catalog };
  }

  it('restores the saved position after animals render when returning from detail', async () => {
    const responses: Subject<Animal[]>[] = [];
    const { fixture, router } = await mountWithRouter(() => {
      const response = new Subject<Animal[]>();
      responses.push(response);
      return response;
    });

    await router.navigateByUrl('/collections/at-risk');
    fixture.detectChanges();
    await fixture.whenStable();
    responses[0].next(animals);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    setScrollY(620);
    await router.navigateByUrl('/animals/1');
    fixture.detectChanges();
    await fixture.whenStable();
    scrollTo.mockClear();

    await router.navigateByUrl('/collections/at-risk');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(scrollTo).not.toHaveBeenCalledWith(0, 620);

    responses[1].next(animals);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(scrollTo).not.toHaveBeenCalledWith(0, 620);
    emitScrollEvent(router);
    fixture.detectChanges();
    await fixture.whenStable();
    await waitForAnimationFrame();
    fixture.detectChanges();

    expect(scrollTo).toHaveBeenCalledWith(0, 620);
  });

  it('restores a cached collection position after the router scroll event on return', async () => {
    const { fixture, router } = await mountWithRouter();
    const scrollPositions = TestBed.inject(ScrollPositionService);
    const restore = vi.spyOn(scrollPositions, 'restore');
    const scrollEvents: Scroll[] = [];
    const scrollSubscription = router.events.subscribe((event) => {
      if (event instanceof Scroll) scrollEvents.push(event);
    });

    await router.navigateByUrl('/collections/at-risk');
    fixture.detectChanges();
    await fixture.whenStable();

    setScrollY(620);
    await router.navigateByUrl('/animals/1');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(scrollPositions.restore('collection:at-risk')).toBe(620);
    scrollTo.mockClear();

    await router.navigateByUrl('/collections/at-risk');
    fixture.detectChanges();
    await fixture.whenStable();
    emitScrollEvent(router);
    fixture.detectChanges();
    await fixture.whenStable();
    await waitForAnimationFrame();
    fixture.detectChanges();

    expect(scrollEvents.length).toBeGreaterThan(0);
    expect(restore).toHaveBeenCalledWith('collection:at-risk');
    expect(scrollTo.mock.calls.at(-1)).toEqual([0, 620]);
    scrollSubscription.unsubscribe();
  });

  it('starts at the top on a fresh visit instead of restoring an old position', async () => {
    const { fixture, router } = await mountWithRouter();

    TestBed.inject(ScrollPositionService).save('collection:at-risk', 620);
    setScrollY(900);
    scrollTo.mockClear();
    const restore = vi.spyOn(TestBed.inject(ScrollPositionService), 'restore');
    await router.navigateByUrl('/collections/at-risk');
    fixture.detectChanges();
    await fixture.whenStable();
    emitScrollEvent(router);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(restore).not.toHaveBeenCalledWith('collection:at-risk');
    expect(scrollTo).not.toHaveBeenCalledWith(0, 620);
  });

  it('renders the tiny collection in order with ranks, stats, images and fallback links', async () => {
    const { fixture, element } = await mount('tiny');
    const cards = Array.from(element.querySelectorAll<HTMLAnchorElement>('.animal-card'));

    expect(element.querySelector('h1')?.textContent).toBe('Tiny ones');
    expect(element.querySelector('.collection-header p')?.textContent).toContain('15 cm or less');
    expect(element.querySelector('.collection-count')?.textContent).toBe('2 animals');
    const measureSwitch = element.querySelector<HTMLElement>('.collection-measure-switch');
    expect(measureSwitch?.getAttribute('role')).toBe('radiogroup');
    expect(measureSwitch?.getAttribute('aria-label')).toBe('Measure');
    const measureButtons = Array.from(measureSwitch!.querySelectorAll<HTMLButtonElement>('button'));
    expect(measureButtons.map((button) => button.textContent?.trim())).toEqual([
      'Body length',
      'Wingspan',
      'Leg span',
    ]);
    expect(measureButtons.map((button) => button.getAttribute('role'))).toEqual([
      'radio',
      'radio',
      'radio',
    ]);
    expect(measureButtons.map((button) => button.getAttribute('aria-checked'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    expect(measureButtons.map((button) => button.tabIndex)).toEqual([0, -1, -1]);
    expect(cards.map((card) => card.querySelector('.card-name')?.textContent)).toEqual([
      'Tiny frog',
      'Pocket bird',
    ]);
    expect(cards.map((card) => card.getAttribute('href'))).toEqual(['/animals/1', '/animals/2']);
    expect(cards.map((card) => card.querySelector('.rank')?.textContent)).toEqual(['1', '2']);
    expect(cards[0].querySelector('.scientific-name')?.textContent).toBe('Frogus minimus');
    expect(cards[0].querySelector('.card-stat')?.textContent).toBe('Up to 10 cm');
    expect(cards[0].querySelector('img')?.getAttribute('alt')).toBe('');
    expect(cards[0].querySelector('img')?.getAttribute('loading')).toBe('lazy');
    expect(cards[1].querySelector('.image-frame img')).toBeNull();
    expect(cards[1].querySelector('.image-frame')).not.toBeNull();
    expect(element.querySelector('.collection-links a[href="/"]')?.textContent).toContain(
      'Back to home',
    );
    expect(element.querySelector('.collection-links a[href="/animals"]')?.textContent).toContain(
      'Browse all 5 animals',
    );

    cards[0].querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(cards[0].querySelector('.image-frame img')).toBeNull();
    expect(cards[0].getAttribute('href')).toBe('/animals/1');
  });

  it('renders a three-place podium first in DOM order and continuous ranks in the grid', async () => {
    const media = {
      src: '/media/3f/animal-960.webp',
      srcset: '/media/3f/animal-480.webp 480w, /media/3f/animal-960.webp 960w',
      width: 960,
      height: 640,
    };
    const rankedAnimals = [
      animal(11, {
        commonName: 'First place',
        scientificName: 'Species primus',
        lifespanMonthsMax: 1200,
        thumbnailUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/3f/animal.jpg',
        thumbnail: media,
      }),
      animal(12, { commonName: 'Second place', lifespanMonthsMax: 1080 }),
      animal(13, { commonName: 'Third place', lifespanMonthsMax: 960 }),
      animal(14, { commonName: 'Fourth place', lifespanMonthsMax: 840 }),
      animal(15, { commonName: 'Fifth place', lifespanMonthsMax: 720 }),
    ];
    const { element } = await mount('longest', () => of(rankedAnimals));
    const podium = Array.from(
      element.querySelectorAll<HTMLAnchorElement>('.collection-podium .animal-card'),
    );
    const grid = element.querySelector<HTMLOListElement>('.collection-grid-ranked');
    const gridCards = Array.from(grid!.querySelectorAll<HTMLAnchorElement>('.animal-card'));
    const allCards = [...podium, ...gridCards];

    expect(podium.map((card) => card.querySelector('.card-name')?.textContent)).toEqual([
      'First place',
      'Second place',
      'Third place',
    ]);
    expect(podium.map((card) => card.querySelector('.rank')?.textContent)).toEqual(['1', '2', '3']);
    expect(podium[0].classList.contains('size-podium-first')).toBe(true);
    expect(podium[1].classList.contains('size-podium')).toBe(true);
    expect(podium[2].classList.contains('size-podium')).toBe(true);
    expect(podium[0].querySelector('.card-stat')?.textContent).toBe('Up to 100 years');
    expect(grid?.getAttribute('start')).toBe('4');
    expect(gridCards.map((card) => card.querySelector('.rank')?.textContent)).toEqual(['4', '5']);
    expect(allCards.map((card) => card.querySelector('.visually-hidden')?.textContent)).toEqual([
      'Rank 1',
      'Rank 2',
      'Rank 3',
      'Rank 4',
      'Rank 5',
    ]);
    expect(allCards.map((card) => card.getAttribute('href'))).toEqual([
      '/animals/11',
      '/animals/12',
      '/animals/13',
      '/animals/14',
      '/animals/15',
    ]);
    const image = podium[0].querySelector('img')!;
    expect(image.getAttribute('src')).toBe(media.src);
    expect(image.getAttribute('srcset')).toBe(media.srcset);
    expect(image.getAttribute('loading')).toBe('lazy');
    expect(image.getAttribute('fetchpriority')).toBeNull();
  });

  it('renders one ranked animal without empty podium slots or a grid', async () => {
    const { element } = await mount('longest', () =>
      of([animal(6, { commonName: 'Only animal', lifespanMonthsMax: 600 })]),
    );
    const podium = element.querySelectorAll('.collection-podium .animal-card');

    expect(podium).toHaveLength(1);
    expect(podium[0].classList.contains('size-podium-first')).toBe(true);
    expect(podium[0].querySelector('.rank')?.textContent).toBe('1');
    expect(element.querySelector('.collection-grid-ranked')).toBeNull();
  });

  it('renders only the two available podium ranks and no grid', async () => {
    const { element } = await mount('longest', () =>
      of([
        animal(6, { commonName: 'First animal', lifespanMonthsMax: 600 }),
        animal(7, { commonName: 'Second animal', lifespanMonthsMax: 480 }),
      ]),
    );
    const podium = Array.from(element.querySelectorAll('.collection-podium .animal-card'));

    expect(podium).toHaveLength(2);
    expect(podium.map((card) => card.querySelector('.rank')?.textContent)).toEqual(['1', '2']);
    expect(element.querySelector('.collection-grid-ranked')).toBeNull();
  });

  it('keeps three ranked animals in the podium without an empty grid', async () => {
    const { element } = await mount('longest', () =>
      of([
        animal(6, { lifespanMonthsMax: 600 }),
        animal(7, { lifespanMonthsMax: 480 }),
        animal(8, { lifespanMonthsMax: 360 }),
      ]),
    );
    const podium = Array.from(element.querySelectorAll('.collection-podium .animal-card'));

    expect(podium).toHaveLength(3);
    expect(podium.map((card) => card.querySelector('.rank')?.textContent)).toEqual(['1', '2', '3']);
    expect(element.querySelector('.collection-grid-ranked')).toBeNull();
  });

  it('switches the tiny collection to wingspan and falls back for invalid measures', async () => {
    const { fixture, element } = await mount('tiny');
    const intro = () => element.querySelector('.collection-header p')?.textContent;
    const selectedMeasure = () =>
      element.querySelector('.collection-measure-switch [aria-checked="true"]')?.textContent;

    fixture.componentRef.setInput('measure', 'wingspan');
    fixture.detectChanges();

    expect(intro()).toContain('wingspan of 15 cm or less');
    expect(element.querySelector('.collection-count')?.textContent).toBe('1 animal');
    expect(element.querySelectorAll('.animal-card')).toHaveLength(1);
    expect(element.querySelector('.card-name')?.textContent).toBe('Privet hawk moth');
    expect(element.querySelector('.rank')?.textContent).toBe('1');
    expect(element.querySelector('.card-stat')?.textContent).toBe('Wingspan up to 12 cm');
    expect(selectedMeasure()).toContain('Wingspan');

    fixture.componentRef.setInput('measure', 'foo');
    fixture.detectChanges();

    expect(element.querySelector('.collection-count')?.textContent).toBe('2 animals');
    expect(element.querySelectorAll('.animal-card')).toHaveLength(2);
    expect(intro()).toContain('body length of 15 cm or less');
    expect(selectedMeasure()).toContain('Body length');
  });

  it('switches the tiny collection to leg span and formats its metric', async () => {
    const { fixture, element } = await mount('tiny');
    fixture.componentRef.setInput('measure', 'legspan');
    fixture.detectChanges();

    expect(element.querySelector('.collection-header p')?.textContent).toContain(
      'leg span of 15 cm or less',
    );
    expect(element.querySelector('.collection-count')?.textContent).toBe('1 animal');
    expect(element.querySelectorAll('.animal-card')).toHaveLength(1);
    expect(element.querySelector('.card-name')?.textContent).toBe('Ordinary animal');
    expect(element.querySelector('.card-stat')?.textContent).toBe('Leg span up to 10 cm');
    expect(
      element.querySelector('.collection-measure-switch [aria-checked="true"]')?.textContent,
    ).toContain('Leg span');
  });

  it('does not rank unknown-only measurements as tiny animals', async () => {
    const unknownOnly = animal(9, {
      commonName: 'Unknown length animal',
      lengthMmMin: null,
      lengthMmMax: null,
      unknownFacts: ['length'],
    });
    const { element } = await mount('tiny', () => of([...animals, unknownOnly]));

    expect(element.querySelector('.collection-count')?.textContent).not.toContain('Unknown length');
    expect(
      Array.from(element.querySelectorAll('.card-name')).map((name) => name.textContent),
    ).not.toContain('Unknown length animal');
  });

  it('shows the measure switch only on the tiny collection', async () => {
    const { fixture, element } = await mount('tiny');

    expect(element.querySelector('.collection-measure-switch')).not.toBeNull();

    fixture.componentRef.setInput('theme', 'at-risk');
    fixture.detectChanges();
    expect(element.querySelector('.collection-measure-switch')).toBeNull();

    fixture.componentRef.setInput('theme', 'longest');
    fixture.detectChanges();
    expect(element.querySelector('.collection-measure-switch')).toBeNull();
  });

  it('shows only at-risk statuses with their status colours and no rank numbers', async () => {
    const riskAnimals = [
      animal(1, { commonName: 'Endangered', iucnStatus: 'endangered' }),
      animal(2, { commonName: 'Critical', iucnStatus: 'critically endangered' }),
      animal(3, { commonName: 'Wild extinct', iucnStatus: 'extinct in the wild' }),
      animal(4, { commonName: 'Vulnerable', iucnStatus: 'vulnerable' }),
      animal(5, { commonName: 'Pending', iucnStatus: 'endangered', status: 'pending' }),
    ];
    const { element } = await mount('at-risk', () => of(riskAnimals));
    const cards = Array.from(
      element.querySelectorAll<HTMLElement>('.collection-grid .animal-card'),
    );

    expect(element.querySelector('.collection-podium')).toBeNull();
    expect(cards.map((card) => card.querySelector('.card-name')?.textContent)).toEqual([
      'Wild extinct',
      'Critical',
      'Endangered',
    ]);
    expect(cards.every((card) => card.querySelector('.rank') === null)).toBe(true);
    expect(cards[2].querySelector('.card-badge')?.getAttribute('data-status')).toBe('endangered');
    expect(cards[2].querySelector('.card-badge')?.textContent).toBe('Endangered');
  });

  it('sorts collections and updates their English page titles and metrics', async () => {
    const { fixture, element, catalog } = await mount('tiny');
    const title = TestBed.inject(Title);

    expect(title.getTitle()).toBe('Tiny ones · Unusual Animals');
    expect(element.querySelector('h1')?.textContent).toBe('Tiny ones');
    expect(element.querySelector('.card-stat')?.textContent).toBe('Up to 10 cm');
    expect(catalog.publicAnimals).toHaveBeenCalledWith();

    fixture.componentRef.setInput('theme', 'longest');
    fixture.detectChanges();
    expect(title.getTitle()).toBe('Living the longest · Unusual Animals');
    expect(
      Array.from(element.querySelectorAll('.card-name')).map((name) => name.textContent),
    ).toEqual(['Pocket bird', 'Tiny frog']);
    expect(element.querySelector('.card-stat')?.textContent).toBe('Up to 50 years');

    fixture.componentRef.setInput('theme', 'at-risk');
    fixture.detectChanges();
    expect(element.querySelector('.card-badge')?.textContent).toBe('Critically endangered');
  });

  it('shows loading and empty states with both navigation links', async () => {
    const response = new Subject<Animal[]>();
    const catalog = { publicAnimals: vi.fn(() => response.asObservable()) };
    TestBed.configureTestingModule({
      imports: [CollectionPage],
      providers: [provideRouter([]), { provide: AnimalCatalogService, useValue: catalog }],
    });
    const fixture = TestBed.createComponent(CollectionPage);
    fixture.componentRef.setInput('theme', 'tiny');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[aria-busy="true"]')?.textContent).toContain('Loading');

    response.next([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(element.querySelector('.collection-empty')?.textContent).toContain('No animals match');
    expect(element.querySelectorAll('.collection-links a')).toHaveLength(2);
  });

  it('shows an error and retries the catalog request', async () => {
    const requests = [throwError(() => new Error('offline')), of(animals)];
    const { fixture, element, catalog } = await mount('tiny', () => requests.shift()!);

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not load the animals.',
    );
    element.querySelector<HTMLButtonElement>('.collection-state button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(catalog.publicAnimals).toHaveBeenCalledTimes(2);
    expect(element.querySelector('.animal-card')).not.toBeNull();
  });
});
