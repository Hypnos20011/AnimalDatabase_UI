import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { TopSearch } from '../animal-model/top-search.model';
import { AnimalListState } from '../animals-list/animal-list-state';
import { FavoriteItem, FavoritesService } from '../animals-list/favorites.service';
import { RecentlyViewedItem, RecentlyViewedService } from '../animals-list/recently-viewed.service';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { SearchService } from '../animals-list/search.service';
import { TopSearchDays } from '../animals-list/top-search-window';
import { Home } from './home';

const catalogAnimals = [
  animal(1, {
    commonName: 'Aye-aye',
    scientificName: 'Daubentonia madagascariensis',
    iucnStatus: 'critically endangered',
    taxonomicClass: 'mammal',
    habitatTypes: ['forest'],
    rangeAreas: ['africa'],
    lengthMmMax: 400,
    lifespanMonthsMax: 240,
    profile: 'Fun fact: It taps on trees.\n\nIt lives in Madagascar.',
  }),
  animal(2, {
    commonName: 'Axolotl',
    iucnStatus: 'endangered',
    taxonomicClass: 'amphibian',
    habitatTypes: ['freshwater'],
    rangeAreas: ['north america'],
    lengthMmMax: 300,
    lifespanMonthsMax: 180,
  }),
  animal(3, {
    commonName: 'Okapi',
    iucnStatus: 'vulnerable',
    taxonomicClass: 'mammal',
    habitatTypes: ['forest'],
    rangeAreas: ['africa'],
    lengthMmMax: 2500,
    lifespanMonthsMax: 300,
  }),
  animal(4, {
    commonName: 'Shoebill',
    iucnStatus: 'least concern',
    taxonomicClass: 'bird',
    habitatTypes: ['wetland'],
    rangeAreas: ['africa'],
    lengthMmMax: 1500,
    lifespanMonthsMax: 500,
  }),
];

async function settleFragmentScroll(fixture: {
  detectChanges(): void;
  whenStable(): Promise<unknown>;
}) {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve));
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
  await new Promise((resolve) => setTimeout(resolve));
  await new Promise((resolve) => setTimeout(resolve));
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
  await fixture.whenStable();
}

const topSearches: TopSearch[] = catalogAnimals.slice(0, 3).map((item, index) => ({
  animalId: item.id,
  commonName: `English ${item.commonName}`,
  thumbnailUrl: item.thumbnailUrl,
  thumbnail: item.thumbnail,
  searchCount: 20 - index,
}));

function animal(id: number, patch: Partial<Animal> = {}): Animal {
  return {
    id,
    commonName: `Animal ${id}`,
    scientificName: null,
    taxonomicClass: null,
    habitatTypes: [],
    iucnStatus: null,
    lengthMmMin: null,
    lengthMmMax: null,
    wingspanMmMin: null,
    wingspanMmMax: null,
    legSpanMmMin: null,
    legSpanMmMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    thumbnailUrl: `https://upload.wikimedia.org/example-${id}.jpg`,
    profile: 'A short profile sentence.',
    status: 'approved',
    createdAt: '2020-01-01T00:00:00',
    ...patch,
  } as unknown as Animal;
}

describe('Home', () => {
  const recent = { recent: signal<RecentlyViewedItem[]>([]) };
  const favoriteItems = { favorites: signal<FavoriteItem[]>([]) };

  beforeEach(() => {
    localStorage.clear();
    recent.recent.set([]);
    favoriteItems.favorites.set([]);
  });

  async function setup(
    options: {
      animals?: Animal[];
      catalogRequest?: Observable<Animal[]>;
      topSearchRequest?: Observable<TopSearch[]>;
      topSearches?: TopSearch[];
      recordRequest?: () => Observable<void>;
      routes?: Routes;
    } = {},
  ) {
    const animals = options.animals ?? catalogAnimals;
    const publicAnimals = vi.fn(() => options.catalogRequest ?? of(animals));
    const getTop = vi.fn(() => options.topSearchRequest ?? of(options.topSearches ?? topSearches));
    const record = vi.fn(() => options.recordRequest?.() ?? of(undefined));
    const days = signal<TopSearchDays>(30);
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter(options.routes ?? []),
        { provide: AnimalCatalogService, useValue: { publicAnimals } },
        { provide: SearchService, useValue: { getTop, record } },
        { provide: AnimalListState, useValue: { topSearchDays: days } },
        { provide: FavoritesService, useValue: favoriteItems },
        { provide: RecentlyViewedService, useValue: recent },
      ],
    });
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    return {
      fixture,
      element: fixture.nativeElement as HTMLElement,
      getTop,
      record,
      days,
      router,
    };
  }

  it('renders the headline, featured cards, top searches, themed rows and browse sections', async () => {
    const { element, getTop } = await setup({
      animals: [
        { ...catalogAnimals[0], thumbnailFocusX: 24, thumbnailFocusY: 72 },
        ...catalogAnimals.slice(1),
        animal(5, { commonName: 'New animal' }),
      ],
    });

    expect(element.querySelector('h2')?.textContent).toContain(
      "Meet the world's weirdest and most wonderful animals.",
    );
    expect(element.querySelectorAll('.featured .size-hero')).toHaveLength(1);
    expect(element.querySelectorAll('.featured .size-side')).toHaveLength(4);
    const sideCard = element.querySelector<HTMLElement>('.featured .size-side')!;
    expect(getComputedStyle(sideCard.querySelector('.card-name')!).fontSize).toBe('22.4px');
    expect(getComputedStyle(sideCard.querySelector('.card-line')!).webkitLineClamp).toBe('3');
    expect(getComputedStyle(sideCard.querySelector('.main-photo')!).objectFit).toBe('cover');
    expect(
      Array.from(element.querySelectorAll<HTMLImageElement>('.featured .main-photo')).every(
        (image) =>
          image.getAttribute('loading') === 'eager' &&
          image.getAttribute('fetchpriority') === 'high',
      ),
    ).toBe(true);
    const nonFeaturedImages = element.querySelectorAll<HTMLImageElement>(
      '.theme-row .main-photo, .top-searches .main-photo',
    );
    expect(nonFeaturedImages.length).toBeGreaterThan(0);
    expect(
      Array.from(nonFeaturedImages).every(
        (image) =>
          image.getAttribute('loading') === 'lazy' && image.getAttribute('fetchpriority') === null,
      ),
    ).toBe(true);
    expect(element.querySelector('.top-searches')).not.toBeNull();
    expect(element.querySelectorAll('.theme-row')).toHaveLength(2);
    expect(
      Array.from(element.querySelectorAll('.theme-row .card-row')).every((row) =>
        row.hasAttribute('appHorizontalWheel'),
      ),
    ).toBe(true);
    expect(element.querySelectorAll('.top-searches app-animal-card')).toHaveLength(3);
    const topSearchCard = element.querySelector('.top-searches app-animal-card');
    const topSearchPhoto = topSearchCard?.querySelector<HTMLImageElement>('.main-photo');
    expect(topSearchPhoto).not.toBeNull();
    expect(topSearchPhoto?.getAttribute('loading')).toBe('lazy');
    expect(topSearchPhoto?.style.objectPosition).toBe('24% 72%');
    expect(topSearchCard?.querySelector('.image-frame')?.contains(topSearchPhoto!)).toBe(true);
    expect(element.querySelector('.top-searches .rank')?.textContent?.trim()).toBe('1');
    expect(element.querySelector('.top-searches .card-name')?.textContent?.trim()).toBe('Aye-aye');
    expect(
      element
        .querySelector('.top-searches [role="tabpanel"] .card-row')
        ?.hasAttribute('appHorizontalWheel'),
    ).toBe(true);
    expect(element.querySelector('#kinds')).toBeNull();
    expect(element.querySelector('#habitats')).toBeNull();
    expect(element.querySelector('#regions')).not.toBeNull();
    expect(element.querySelector('.browse-all')?.textContent).toContain('Browse all 5 animals');
    expect(getTop).toHaveBeenCalledWith(7, 30);
  });

  it('shows range-area chips that open the filtered list', async () => {
    const { element } = await setup({
      animals: [animal(1, { commonName: 'Okapi', rangeAreas: ['africa', 'africa'] })],
    });
    const chips = Array.from(element.querySelectorAll<HTMLAnchorElement>('#regions .pill'));

    expect(chips.map((chip) => chip.querySelector('span')?.textContent?.trim())).toEqual([
      'Africa',
    ]);
    expect(chips[0].getAttribute('href')).toBe('/animals?range=africa');
  });

  it('keeps a neutral photo placeholder and search details when a top-search animal has no image', async () => {
    const searchesWithoutFirstImage = topSearches.map((search, index) =>
      index === 0 ? { ...search, thumbnailUrl: null, thumbnail: null } : search,
    );
    const { element } = await setup({
      animals: [
        animal(1, { commonName: 'Aye-aye', thumbnailUrl: null, thumbnail: null }),
        ...catalogAnimals.slice(1),
      ],
      topSearches: searchesWithoutFirstImage,
    });
    const card = element.querySelector('.top-searches app-animal-card');
    const frame = card?.querySelector<HTMLElement>('.image-frame');

    expect(frame).not.toBeNull();
    expect(frame?.querySelector('img')).toBeNull();
    expect(frame?.querySelector('app-no-photo-placeholder')?.textContent?.trim()).toBe(
      'No photo known yet',
    );
    expect(card?.querySelector('.card-name')?.textContent?.trim()).toBe('Aye-aye');
    expect(card?.querySelector('.card-line')?.textContent).toContain('20 searches');
  });

  it('names horizontal card rows as regions from their visible headings', async () => {
    const { element } = await setup();
    const themeRow = element.querySelector<HTMLElement>('.theme-row .card-row')!;
    const themeHeading = themeRow.closest('.theme-row')?.querySelector('h2');
    const topSearchesRow = element.querySelector<HTMLElement>(
      '.top-searches [role="tabpanel"] .card-row',
    )!;

    expect(themeRow.getAttribute('role')).toBe('region');
    expect(themeRow.getAttribute('aria-labelledby')).toBe(themeHeading?.id);
    expect(themeHeading?.textContent).toBe('Most at risk');
    expect(themeRow.hasAttribute('aria-label')).toBe(false);
    expect(topSearchesRow.getAttribute('role')).toBe('region');
    expect(topSearchesRow.getAttribute('aria-labelledby')).toBe('top-searches-title');
    expect(element.querySelector('#top-searches-title')?.textContent).toBe('Top searches');
  });

  it('does not attach wheel scrolling to the Top searches loading skeleton', async () => {
    const request = new Subject<TopSearch[]>();
    const { fixture, element } = await setup({ topSearchRequest: request });
    const skeleton = element.querySelector<HTMLElement>(
      '.top-searches .card-row[aria-hidden="true"]',
    )!;

    expect(skeleton).not.toBeNull();
    expect(skeleton.hasAttribute('appHorizontalWheel')).toBe(false);

    request.next(topSearches);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(
      element.querySelector('.top-searches .card-row--single')?.hasAttribute('appHorizontalWheel'),
    ).toBe(true);
  });

  it('links each themed row to its collection and uses the renamed tiny heading', async () => {
    const { element } = await setup({
      animals: [
        animal(1, {
          commonName: 'Endangered animal',
          iucnStatus: 'endangered',
          lengthMmMax: 151,
          lifespanMonthsMax: 359,
        }),
        animal(2, {
          commonName: 'Tiny long-lived animal',
          iucnStatus: 'vulnerable',
          lengthMmMax: 150,
          lifespanMonthsMax: 360,
        }),
        animal(3, {
          commonName: 'Privet hawk moth',
          wingspanMmMin: 90,
          wingspanMmMax: 120,
        }),
        animal(4, {
          commonName: 'Leg-span-only animal',
          legSpanMmMax: 100,
        }),
      ],
    });
    const seeAll = (headingId: string) =>
      element.querySelector(`#${headingId}`)?.closest('.theme-row')?.querySelector('.see-all');
    const tinyRow = element.querySelector('#tiny-heading')?.closest('.theme-row');
    const pairedRows = element.querySelector<HTMLElement>('.paired-theme-rows');
    const longestRow = element
      .querySelector<HTMLElement>('#longest-heading')
      ?.closest('app-home-theme-row');

    expect(seeAll('risk-heading')?.getAttribute('href')).toBe('/collections/at-risk');
    expect(seeAll('tiny-heading')?.getAttribute('href')).toBe('/collections/tiny');
    expect(seeAll('longest-heading')?.getAttribute('href')).toBe('/collections/longest');
    expect(seeAll('risk-heading')?.getAttribute('href')).not.toContain('?');
    expect(seeAll('tiny-heading')?.getAttribute('href')).not.toContain('?');
    expect(seeAll('longest-heading')?.getAttribute('href')).not.toContain('?');
    expect(element.querySelector('#tiny-heading')?.textContent).toBe('Tiny ones');
    expect(tinyRow?.querySelectorAll('.card-name')).toHaveLength(1);
    expect(longestRow).not.toBeNull();
    expect(getComputedStyle(pairedRows!).gridTemplateColumns).toBe('minmax(0, 1fr)');
    expect(longestRow?.querySelector('.card-row')?.classList).toContain('card-row--auto-fill');
    expect(longestRow?.querySelector('.card-row')?.classList).toContain('card-row--auto-fit');
    expect(tinyRow?.textContent).not.toContain('Privet hawk moth');
    expect(tinyRow?.textContent).not.toContain('Leg-span-only animal');
    expect(element.querySelector('.collection-measure-switch')).toBeNull();
  });

  it('limits desktop homepage grids to one row and preserves mobile theme presentations', async () => {
    let columnCount = 7;
    const resizeCallbacks: Array<() => void> = [];
    const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    const setViewportWidth = (width: number) =>
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    class TestResizeObserver implements ResizeObserver {
      constructor(private readonly callback: ResizeObserverCallback) {}

      observe(): void {
        const notify = () => this.callback([], this);
        resizeCallbacks.push(notify);
        notify();
      }

      unobserve(): void {}
      disconnect(): void {}
    }

    const animals = Array.from({ length: 10 }, (_, index) =>
      animal(100 + index, {
        commonName: `Animal ${index}`,
        iucnStatus: 'endangered',
        lengthMmMax: index + 1,
        lifespanMonthsMax: 360 + index,
      }),
    );
    recent.recent.set(animals.map(({ id, commonName }) => ({ id, commonName })));
    favoriteItems.favorites.set(
      animals.map(({ id, commonName }) => ({ id, commonName, starredAt: '2026-01-01' })),
    );

    const originalGetComputedStyle = window.getComputedStyle.bind(window);
    const getComputedStyle = vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
      const style = originalGetComputedStyle(element);
      if (element instanceof HTMLElement && element.matches('.theme-row .card-row')) {
        return new Proxy(style, {
          get(target, property, receiver) {
            if (property === 'gridTemplateColumns') {
              return Array.from({ length: columnCount }, () => '160px').join(' ');
            }
            return Reflect.get(target, property, receiver);
          },
        });
      }
      return style;
    });
    vi.stubGlobal('ResizeObserver', TestResizeObserver);

    try {
      setViewportWidth(1440);
      const { fixture, element } = await setup({ animals });
      const sectionCount = (id: string) =>
        element.querySelector(`#${id}`)?.closest('.theme-row')?.querySelectorAll('app-animal-card')
          .length;
      const rowCounts = () =>
        [
          'recent-heading',
          'risk-heading',
          'tiny-heading',
          'longest-heading',
          'favorites-heading',
        ].map(sectionCount);

      expect(rowCounts()).toEqual([7, 7, 7, 7, 7]);

      columnCount = 3;
      setViewportWidth(1024);
      resizeCallbacks.forEach((notify) => notify());
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();

      expect(rowCounts()).toEqual([3, 3, 3, 3, 3]);

      setViewportWidth(400);
      resizeCallbacks.forEach((notify) => notify());
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();

      expect(rowCounts()).toEqual([10, 8, 10, 10, 10]);
      expect(
        element
          .querySelector('#risk-heading')
          ?.closest('.theme-row')
          ?.querySelector('.card-row')
          ?.classList.contains('card-row--carousel'),
      ).toBe(true);
      expect(element.querySelectorAll('app-home-explore app-animal-row')).toHaveLength(8);
      expect(element.querySelector('.paired-theme-rows')).not.toBeNull();
      expect(element.querySelector('app-home-explore')).not.toBeNull();
    } finally {
      if (originalInnerWidth) {
        Object.defineProperty(window, 'innerWidth', originalInnerWidth);
      } else {
        Reflect.deleteProperty(window, 'innerWidth');
      }
      getComputedStyle.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('keeps Top searches in a single row and scrolls card rows immediately for reduced motion', async () => {
    const { element } = await setup();
    const topSearchesRow = element.querySelector<HTMLElement>(
      '.top-searches [role="tabpanel"] .card-row',
    )!;
    const themeRow = element.querySelector<HTMLElement>('.theme-row .card-row')!;
    expect(topSearchesRow.classList.contains('card-row--single')).toBe(true);

    const topScroll = vi.fn();
    const themeScroll = vi.fn();
    Object.defineProperties(topSearchesRow, {
      clientWidth: { configurable: true, value: 500 },
      scrollBy: { configurable: true, value: topScroll },
    });
    Object.defineProperties(themeRow, {
      clientWidth: { configurable: true, value: 400 },
      scrollBy: { configurable: true, value: themeScroll },
    });
    const descriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true }) as MediaQueryList,
    });

    topSearchesRow.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    );
    themeRow.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
    );

    expect(topScroll).toHaveBeenCalledWith({ left: 400, behavior: 'auto' });
    expect(themeScroll).toHaveBeenCalledWith({ left: -320, behavior: 'auto' });
    if (descriptor) Object.defineProperty(window, 'matchMedia', descriptor);
    else Reflect.deleteProperty(window, 'matchMedia');
  });

  it('announces loading and keeps the skeleton until the catalog arrives', async () => {
    const request = new Subject<Animal[]>();
    const { fixture, element } = await setup({ catalogRequest: request });

    expect(element.querySelector('.home-loading[aria-live="polite"]')).not.toBeNull();
    expect(element.querySelector('.skeleton-featured')).not.toBeNull();
    expect(element.textContent).toContain('Loading...');

    request.next(catalogAnimals);
    request.complete();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(element.querySelector('.home-loading')).toBeNull();
    expect(element.querySelector('.featured')).not.toBeNull();
  });

  it('keeps unhighlighted Enter and the Search button on the filtered-list fallback', async () => {
    const { element, router, record } = await setup();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const input = element.querySelector<HTMLInputElement>('#home-search-input')!;
    input.value = '  aye-aye  ';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    input.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
    element
      .querySelector('form.home-search')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    expect(navigate).toHaveBeenCalledWith(['/animals'], { queryParams: { q: 'aye-aye' } });
    expect(record).not.toHaveBeenCalled();

    navigate.mockClear();
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    element.querySelector<HTMLButtonElement>('.home-search button[type="submit"]')!.click();
    expect(navigate).toHaveBeenCalledWith(['/animals'], { queryParams: { q: null } });
  });

  it('shows public name suggestions and navigates after a best-effort search log', async () => {
    const { fixture, element, router, record } = await setup({
      animals: [
        animal(1, { commonName: 'Okapi', scientificName: 'Okapia johnstoni' }),
        animal(2, { commonName: 'Armadillo', scientificName: 'Dasypus novemcinctus' }),
        animal(3, { commonName: 'Hidden animal', status: 'pending' }),
      ],
      recordRequest: () => throwError(() => new Error('429 Too Many Requests')),
    });
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const input = element.querySelector<HTMLInputElement>('#home-search-input')!;

    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    input.focus();
    input.value = 'o';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('[role="option"]')).toBeNull();

    input.value = '  OKA';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    const option = element.querySelector<HTMLElement>('[role="option"]')!;
    expect(option.textContent).toContain('Okapi');
    expect(option.textContent).toContain('Okapia johnstoni');
    expect(option.textContent).not.toContain('Hidden animal');

    option.click();

    expect(record).toHaveBeenCalledWith('  OKA', 1);
    expect(navigate).toHaveBeenCalledWith(['/animals', 1]);
    expect(record.mock.invocationCallOrder[0]).toBeLessThan(navigate.mock.invocationCallOrder[0]);
    expect(element.textContent).not.toContain('429');
  });

  it('keeps the home input, submit button and suggestions inside one search pill', async () => {
    const { element } = await setup();
    const pill = element.querySelector<HTMLFormElement>('form.home-search')!;
    const input = pill.querySelector<HTMLInputElement>('#home-search-input')!;
    const submit = pill.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const suggestions = pill.querySelector('[role="listbox"]')!;

    expect(pill.classList).toContain('search-pill');
    expect(submit.classList).toContain('btn-primary');
    expect(pill.contains(input)).toBe(true);
    expect(pill.contains(submit)).toBe(true);
    expect(suggestions.closest('form.search-pill')).toBe(pill);
    expect(submit.getAttribute('aria-label')).toBeNull();
    expect(submit.textContent?.trim()).toBe('Search animals');
  });

  it('shows recent and favorite rows only for catalog animals in service order', async () => {
    const recentItems = signal<RecentlyViewedItem[]>([
      { id: 4, commonName: 'Old name' },
      { id: 99, commonName: 'Gone' },
    ]);
    const favoriteList = signal<FavoriteItem[]>([
      { id: 3, commonName: 'Okapi', starredAt: '2026-01-01' },
    ]);
    recent.recent = recentItems;
    favoriteItems.favorites = favoriteList;
    const { element } = await setup();

    expect(element.textContent).toContain('Recently viewed');
    expect(element.textContent).toContain('Your favorites');
    expect(
      element.querySelector('#recent-heading')?.parentElement?.nextElementSibling?.textContent,
    ).toContain('Shoebill');
    expect(
      element.querySelector('#favorites-heading')?.parentElement?.nextElementSibling?.textContent,
    ).toContain('Okapi');
    expect(element.textContent).not.toContain('Gone');

    const recentRow = element.querySelector('#recent-heading')?.parentElement
      ?.nextElementSibling as HTMLElement;
    expect(recentRow.classList.contains('card-row')).toBe(true);
    expect(recentRow.classList.contains('card-row--auto-fill')).toBe(true);
    expect(recentRow.classList.contains('card-row--single')).toBe(false);
    expect(recentRow.classList.contains('card-row--carousel')).toBe(false);
    expect(recentRow.hasAttribute('appHorizontalWheel')).toBe(true);
    expect(recentRow.querySelectorAll('app-animal-card')).toHaveLength(1);
  });

  it('omits empty recent and favorite sections', async () => {
    const { element } = await setup();
    expect(element.textContent).not.toContain('Recently viewed');
    expect(element.textContent).not.toContain('Your favorites');
  });

  it('loads the selected top-search window and supports tab keyboard navigation', async () => {
    const { fixture, element, getTop, days } = await setup();
    const tab = (value: number) =>
      element.querySelector<HTMLButtonElement>(`[role="tab"][data-days="${value}"]`)!;

    expect(tab(30).getAttribute('aria-selected')).toBe('true');
    tab(7).click();
    fixture.detectChanges();
    expect(days()).toBe(7);
    expect(getTop).toHaveBeenLastCalledWith(7, 7);

    tab(7).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(days()).toBe(30);
    expect(document.activeElement).toBe(tab(30));
    tab(30).dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    fixture.detectChanges();
    expect(days()).toBe(0);
    expect(document.activeElement).toBe(tab(0));
    tab(0).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    fixture.detectChanges();
    expect(days()).toBe(30);
    expect(document.activeElement).toBe(tab(30));
    tab(30).dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    fixture.detectChanges();
    expect(days()).toBe(7);
    expect(document.activeElement).toBe(tab(7));
  });

  it('keeps the later top-search window when an earlier request finishes late', async () => {
    const requests = new Map<number, Subject<TopSearch[]>>();
    const getTop = vi.fn((_limit: number, days: number) => {
      const request = new Subject<TopSearch[]>();
      requests.set(days, request);
      return request.asObservable();
    });
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        {
          provide: AnimalCatalogService,
          useValue: { publicAnimals: vi.fn(() => of(catalogAnimals)) },
        },
        { provide: SearchService, useValue: { getTop, record: vi.fn(() => of(undefined)) } },
        { provide: AnimalListState, useValue: { topSearchDays: signal<TopSearchDays>(30) } },
        { provide: FavoritesService, useValue: favoriteItems },
        { provide: RecentlyViewedService, useValue: recent },
      ],
    });
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    element.querySelector<HTMLButtonElement>('[role="tab"][data-days="7"]')!.click();
    fixture.detectChanges();
    requests.get(7)!.next(
      catalogAnimals.slice(1, 4).map((item, index) => ({
        animalId: item.id,
        commonName: item.commonName,
        thumbnailUrl: item.thumbnailUrl,
        thumbnail: item.thumbnail,
        searchCount: 4 - index,
      })),
    );
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(
      Array.from(element.querySelectorAll('.top-searches .card-name')).map((name) =>
        name.textContent?.trim(),
      ),
    ).toEqual(['Axolotl', 'Okapi', 'Shoebill']);

    requests.get(30)!.next(topSearches);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(
      Array.from(element.querySelectorAll('.top-searches .card-name')).map((name) =>
        name.textContent?.trim(),
      ),
    ).toEqual(['Axolotl', 'Okapi', 'Shoebill']);
  });

  it('shows the low-search state and hides the section after a top-search error', async () => {
    const { fixture, element, getTop, days } = await setup({ topSearches: [] });
    expect(element.textContent).toContain('Not enough searches in this period yet.');
    element.querySelector<HTMLButtonElement>('.low-state button')!.click();
    fixture.detectChanges();
    expect(days()).toBe(0);
    expect(getTop).toHaveBeenLastCalledWith(7, 0);

    TestBed.resetTestingModule();
    const failed = await setup({ topSearchRequest: throwError(() => new Error('offline')) });
    expect(failed.element.querySelector('.top-searches')).toBeNull();
  });

  it('shows a loading skeleton and retries a failed catalog request', async () => {
    const catalog = {
      publicAnimals: vi
        .fn()
        .mockReturnValueOnce(throwError(() => new Error('offline')))
        .mockReturnValue(of(catalogAnimals)),
    };
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        { provide: AnimalCatalogService, useValue: catalog },
        { provide: SearchService, useValue: { getTop: vi.fn(() => of(topSearches)) } },
        { provide: AnimalListState, useValue: { topSearchDays: signal<TopSearchDays>(30) } },
        { provide: FavoritesService, useValue: favoriteItems },
        { provide: RecentlyViewedService, useValue: recent },
      ],
    });
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not load the animals.',
    );
    expect(element.querySelector('.top-searches')).toBeNull();

    element.querySelector<HTMLButtonElement>('.home-error button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(catalog.publicAnimals).toHaveBeenCalledTimes(2);
    expect(element.querySelector('.featured')).not.toBeNull();
  });

  it('scrolls and focuses a fragment target, clears it, and can repeat the same navigation', async () => {
    const { fixture, router, element } = await setup({
      routes: [{ path: '', component: Home }],
    });
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });

    try {
      await router.navigateByUrl('/#regions');
      await settleFragmentScroll(fixture);

      expect(scrollIntoView).toHaveBeenCalled();
      expect(document.activeElement).toBe(element.querySelector('#regions-heading'));
      expect(router.url).toBe('/');

      const callsAfterFirst = scrollIntoView.mock.calls.length;
      await router.navigateByUrl('/#regions');
      await settleFragmentScroll(fixture);
      expect(scrollIntoView.mock.calls.length).toBeGreaterThan(callsAfterFirst);

      await router.navigateByUrl('/#regions');
      await settleFragmentScroll(fixture);
      expect(document.activeElement).toBe(element.querySelector('#regions-heading'));
      expect(router.url).toBe('/');
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
      else delete (HTMLElement.prototype as { scrollIntoView?: () => void }).scrollIntoView;
    }
  });

  it('sends old kinds and habitats home links to the browse pages', async () => {
    const { fixture, router } = await setup({
      routes: [
        { path: '', component: Home },
        { path: 'kinds', component: Home },
        { path: 'habitats', component: Home },
      ],
    });

    await router.navigateByUrl('/#kinds');
    await fixture.whenStable();
    expect(router.url).toBe('/kinds');

    await router.navigateByUrl('/#habitats');
    await fixture.whenStable();
    expect(router.url).toBe('/habitats');
  });

  it('redirects old kinds and habitats links while the catalog is still loading', async () => {
    const request = new Subject<Animal[]>();
    const { fixture, router } = await setup({
      catalogRequest: request,
      routes: [
        { path: '', component: Home },
        { path: 'kinds', component: Home },
        { path: 'habitats', component: Home },
      ],
    });

    await router.navigateByUrl('/#kinds');
    await fixture.whenStable();
    expect(router.url).toBe('/kinds');
  });

  it('redirects old kinds and habitats links after a catalog error', async () => {
    const { fixture, router } = await setup({
      catalogRequest: throwError(() => new Error('offline')),
      routes: [
        { path: '', component: Home },
        { path: 'kinds', component: Home },
        { path: 'habitats', component: Home },
      ],
    });

    await router.navigateByUrl('/#habitats');
    await fixture.whenStable();
    expect(router.url).toBe('/habitats');
  });

  it.each(['kinds', 'habitats'] as const)(
    'replaces the old /#%s home link so Back does not return to the fragment',
    async (fragment) => {
      const { fixture, router } = await setup({
        routes: [
          { path: '', component: Home },
          { path: 'kinds', component: Home },
          { path: 'habitats', component: Home },
        ],
      });
      const navigate = vi.spyOn(router, 'navigate');

      await router.navigateByUrl(`/#${fragment}`);
      await fixture.whenStable();

      expect(navigate).toHaveBeenCalledWith([`/${fragment}`], { replaceUrl: true });
      expect(router.url).toBe(`/${fragment}`);
    },
  );
});
