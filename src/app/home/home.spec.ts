import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { TopSearch } from '../animal-model/top-search.model';
import { AnimalListState } from '../animals-list/animal-list-state';
import { FavoriteItem, FavoritesService } from '../animals-list/favorites.service';
import { RecentlyViewedItem, RecentlyViewedService } from '../animals-list/recently-viewed.service';
import { LanguageService } from '../shared/i18n/language.service';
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
    lengthMmMax: 400,
    lifespanMonthsMax: 240,
    profile: 'Fun fact: It taps on trees.\n\nIt lives in Madagascar.',
  }),
  animal(2, {
    commonName: 'Axolotl',
    iucnStatus: 'endangered',
    taxonomicClass: 'amphibian',
    habitatTypes: ['freshwater'],
    lengthMmMax: 300,
    lifespanMonthsMax: 180,
  }),
  animal(3, {
    commonName: 'Okapi',
    iucnStatus: 'vulnerable',
    taxonomicClass: 'mammal',
    habitatTypes: ['forest'],
    lengthMmMax: 2500,
    lifespanMonthsMax: 300,
  }),
  animal(4, {
    commonName: 'Shoebill',
    iucnStatus: 'least concern',
    taxonomicClass: 'bird',
    habitatTypes: ['wetland'],
    lengthMmMax: 1500,
    lifespanMonthsMax: 500,
  }),
];

const topSearches: TopSearch[] = catalogAnimals.slice(0, 3).map((item, index) => ({
  animalId: item.id,
  commonName: `English ${item.commonName}`,
  thumbnailUrl: item.thumbnailUrl,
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
      catalogByLanguage?: (language: string) => Observable<Animal[]>;
      topSearchRequest?: Observable<TopSearch[]>;
      topSearches?: TopSearch[];
      recordRequest?: () => Observable<void>;
      routes?: Routes;
    } = {},
  ) {
    const animals = options.animals ?? catalogAnimals;
    const publicAnimals = vi.fn(
      (language: string) =>
        options.catalogByLanguage?.(language) ?? options.catalogRequest ?? of(animals),
    );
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
    const i18n = TestBed.inject(LanguageService);
    return {
      fixture,
      element: fixture.nativeElement as HTMLElement,
      publicAnimals,
      getTop,
      record,
      days,
      router,
      i18n,
    };
  }

  it('renders the headline, featured cards, top searches, themed rows and browse sections', async () => {
    const { element, getTop } = await setup();

    expect(element.querySelector('h2')?.textContent).toContain(
      "Meet the world's strangest animals.",
    );
    expect(element.querySelectorAll('.featured .size-hero')).toHaveLength(1);
    expect(element.querySelectorAll('.featured .size-side')).toHaveLength(2);
    expect(element.querySelector('.top-searches')).not.toBeNull();
    expect(element.querySelectorAll('.theme-row')).toHaveLength(2);
    expect(
      Array.from(element.querySelectorAll('.theme-row .card-row')).every((row) =>
        row.hasAttribute('appHorizontalWheel'),
      ),
    ).toBe(true);
    expect(
      element
        .querySelector('.top-searches [role="tabpanel"] .card-row')
        ?.hasAttribute('appHorizontalWheel'),
    ).toBe(true);
    expect(element.querySelector('#kinds')).not.toBeNull();
    expect(element.querySelector('#habitats')).not.toBeNull();
    expect(element.querySelector('.browse-all')?.textContent).toContain('Browse all 4 animals');
    expect(getTop).toHaveBeenCalledWith(5, 30);
  });

  it('names horizontal card rows as regions from their visible headings', async () => {
    const { element } = await setup();
    const themeRow = element.querySelector<HTMLElement>('.theme-row .card-row')!;
    const themeHeading = themeRow.closest('.theme-row')?.querySelector('h2')!;
    const topSearchesRow = element.querySelector<HTMLElement>(
      '.top-searches [role="tabpanel"] .card-row',
    )!;

    expect(themeRow.getAttribute('role')).toBe('region');
    expect(themeRow.getAttribute('aria-labelledby')).toBe(themeHeading.id);
    expect(themeHeading.textContent).toBe('Most at risk');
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

    expect(seeAll('risk-heading')?.getAttribute('href')).toBe('/collections/at-risk');
    expect(seeAll('tiny-heading')?.getAttribute('href')).toBe('/collections/tiny');
    expect(seeAll('longest-heading')?.getAttribute('href')).toBe('/collections/longest');
    expect(seeAll('risk-heading')?.getAttribute('href')).not.toContain('?');
    expect(seeAll('tiny-heading')?.getAttribute('href')).not.toContain('?');
    expect(seeAll('longest-heading')?.getAttribute('href')).not.toContain('?');
    expect(element.querySelector('#tiny-heading')?.textContent).toBe('Tiny ones');
    expect(tinyRow?.querySelectorAll('.card-name')).toHaveLength(1);
    expect(tinyRow?.textContent).not.toContain('Privet hawk moth');
    expect(tinyRow?.textContent).not.toContain('Leg-span-only animal');
    expect(element.querySelector('.collection-measure-switch')).toBeNull();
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

  it('refreshes home suggestions when the language changes', async () => {
    const english = [animal(1, { commonName: 'Gray wolf', scientificName: 'Canis lupus' })];
    const german = [animal(1, { commonName: 'Grauwolf', scientificName: 'Canis lupus' })];
    const { fixture, element, publicAnimals, i18n } = await setup({
      catalogByLanguage: (language) => of(language === 'de' ? german : english),
    });
    const input = element.querySelector<HTMLInputElement>('#home-search-input')!;
    input.focus();
    input.value = 'gray';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('[role="option"]')?.textContent).toContain('Gray wolf');

    i18n.setLanguage('de');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(publicAnimals).toHaveBeenLastCalledWith('de');
    expect(element.querySelector('[role="option"]')).toBeNull();

    input.value = 'grau';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('[role="option"]')?.textContent).toContain('Grauwolf');
    i18n.setLanguage('en');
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
    expect(getTop).toHaveBeenLastCalledWith(5, 7);

    tab(7).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(days()).toBe(30);
    expect(document.activeElement).toBe(tab(30));
    tab(30).dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    fixture.detectChanges();
    expect(days()).toBe(0);
    expect(document.activeElement).toBe(tab(0));
  });

  it('shows the low-search state and hides the section after a top-search error', async () => {
    const { fixture, element, getTop, days } = await setup({ topSearches: [] });
    expect(element.textContent).toContain('Not enough searches in this period yet.');
    element.querySelector<HTMLButtonElement>('.low-state button')!.click();
    fixture.detectChanges();
    expect(days()).toBe(0);
    expect(getTop).toHaveBeenLastCalledWith(5, 0);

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

  it('keeps featured ids while reloading the catalog for a language change', async () => {
    const { element, fixture, i18n, publicAnimals } = await setup();
    const ids = Array.from(element.querySelectorAll('.featured a.animal-card')).map((link) =>
      link.getAttribute('href'),
    );
    i18n.setLanguage('de');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(publicAnimals).toHaveBeenCalledWith('en');
    expect(publicAnimals).toHaveBeenCalledWith('de');
    expect(i18n.language()).toBe('de');
    const updatedElement = fixture.nativeElement as HTMLElement;
    expect(
      Array.from(updatedElement.querySelectorAll('.featured a.animal-card')).map((link) =>
        link.getAttribute('href'),
      ),
    ).toEqual(ids);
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
      await router.navigateByUrl('/#kinds');
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(element.querySelector('#kinds-heading'));
      expect(router.url).toBe('/');

      await router.navigateByUrl('/#kinds');
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(scrollIntoView).toHaveBeenCalledTimes(2);
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
      else delete (HTMLElement.prototype as { scrollIntoView?: () => void }).scrollIntoView;
    }
  });
});
