import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  ParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { of, Subject } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { provideLockedAdmin } from './animals-list-test-support';
import { AnimalListState } from './animal-list-state';
import { AnimalsList } from './animals-list';
import { FAVORITES_STORAGE } from './favorites.service';
import { SearchService } from './search.service';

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
    habitatTypes: ['forest'],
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
    ...patch,
  } as unknown as Animal;
}

const animals = [
  animal(1, 'Okapi', { taxonomicClass: 'mammal' }),
  animal(2, 'Shoebill', { taxonomicClass: 'bird' }),
  animal(3, 'Kiwi', { taxonomicClass: 'bird' }),
];

describe('AnimalsList URL writes', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function setup(options: {
    params?: Record<string, string>;
    seedFavoritesOnly?: boolean;
    navigate?: Router['navigate'];
    params$?: Subject<ParamMap>;
    snapshot?: { current: ParamMap };
  } = {}) {
    const params = options.params ?? {};
    const snapshot = options.snapshot ?? { current: convertToParamMap(params) };
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: options.params$?.asObservable() ?? of(convertToParamMap(params)),
            snapshot: {
              get queryParamMap() {
                return snapshot.current;
              },
            },
          },
        },
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(animals)) } },
        { provide: SearchService, useValue: { getTop: vi.fn(() => of([])), record: vi.fn() } },
      ],
    });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockImplementation(
      options.navigate ??
        ((_commands, extras) => {
          snapshot.current = convertToParamMap(
            (extras?.queryParams ?? {}) as Record<string, string>,
          );
          return Promise.resolve(true);
        }),
    );
    const state = TestBed.inject(AnimalListState);
    if (options.seedFavoritesOnly) state.favoritesOnly.set(true);
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    if (options.params$) options.params$.next(snapshot.current);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, list: fixture.componentInstance, navigate, snapshot, state };
  }

  it('clears a saved favorites-only view when a shared class link omits favorites', async () => {
    localStorage.setItem(
      FAVORITES_STORAGE,
      JSON.stringify([{ id: 3, commonName: 'Kiwi', starredAt: '2026-11-01T10:00:00.000Z' }]),
    );
    const { list } = await setup({ params: { class: 'bird' }, seedFavoritesOnly: true });

    expect(list.favoritesOnly()).toBe(false);
    expect(list.filteredAnimals().map((entry) => entry.commonName)).toEqual(['Shoebill', 'Kiwi']);
  });

  it('applies a later URL change after a failed list URL write', async () => {
    const params$ = new Subject<ParamMap>();
    const snapshot = { current: convertToParamMap({}) };
    const { fixture, list } = await setup({
      params$,
      snapshot,
      navigate: () => Promise.reject(new Error('navigation failed')),
    });

    list.query.set('okapi');
    fixture.detectChanges();
    await fixture.whenStable();

    snapshot.current = convertToParamMap({ q: 'kiwi' });
    params$.next(snapshot.current);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(list.query()).toBe('kiwi');
    expect(list.filteredAnimals().map((entry) => entry.commonName)).toEqual(['Kiwi']);
  });

  it('keeps the latest filters after overlapping URL writes finish out of order', async () => {
    const snapshot = { current: convertToParamMap({}) };
    const pending: Array<(ok: boolean) => void> = [];
    const { fixture, list, navigate } = await setup({
      snapshot,
      navigate: (_commands, extras) =>
        new Promise<boolean>((resolve) => {
          pending.push((ok) => {
            snapshot.current = convertToParamMap(
              (extras?.queryParams ?? {}) as Record<string, string>,
            );
            resolve(ok);
          });
        }),
    });
    while (pending.length > 0) pending.shift()!(true);
    await fixture.whenStable();
    navigate.mockClear();
    pending.length = 0;

    list.query.set('okapi');
    fixture.detectChanges();
    list.query.set('kiwi');
    fixture.detectChanges();

    expect(pending).toHaveLength(2);
    pending[0](true);
    await fixture.whenStable();
    pending[1](true);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(list.query()).toBe('kiwi');
    expect(list.filteredAnimals().map((entry) => entry.commonName)).toEqual(['Kiwi']);
    expect(navigate).toHaveBeenLastCalledWith([], {
      queryParams: { q: 'kiwi' },
      replaceUrl: true,
    });
  });

  it('ignores inbound URL updates until the latest overlapping write finishes', async () => {
    const params$ = new Subject<ParamMap>();
    const snapshot = { current: convertToParamMap({}) };
    const pending: Array<(ok: boolean) => void> = [];
    const { fixture, list } = await setup({
      params$,
      snapshot,
      navigate: (_commands, extras) =>
        new Promise<boolean>((resolve) => {
          pending.push((ok) => {
            snapshot.current = convertToParamMap(
              (extras?.queryParams ?? {}) as Record<string, string>,
            );
            resolve(ok);
          });
        }),
    });
    while (pending.length > 0) pending.shift()!(true);
    await fixture.whenStable();
    pending.length = 0;

    list.query.set('okapi');
    fixture.detectChanges();
    list.query.set('kiwi');
    fixture.detectChanges();

    expect(pending).toHaveLength(2);
    pending[0](true);
    await fixture.whenStable();

    snapshot.current = convertToParamMap({ q: 'okapi' });
    params$.next(snapshot.current);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(list.query()).toBe('kiwi');
    expect(list.filteredAnimals().map((entry) => entry.commonName)).toEqual(['Kiwi']);

    pending[1](true);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(list.query()).toBe('kiwi');
    expect(list.filteredAnimals().map((entry) => entry.commonName)).toEqual(['Kiwi']);
  });

  it('writes habitat, range, status and measurement filters into the URL', async () => {
    const { fixture, list, navigate } = await setup();
    navigate.mockClear();

    list.selectedHabitats.set(new Set(['forest']));
    list.selectedRangeAreas.set(new Set(['africa']));
    list.selectedStatuses.set(new Set(['endangered']));
    list.lengthFrom.set(10);
    list.weightTo.set(2);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: {
        habitat: 'forest',
        status: 'endangered',
        range: 'africa',
        lengthFrom: '10',
        weightTo: '2',
      },
      replaceUrl: true,
    });
  });

  it('writes and clears the favorites-only flag in the URL', async () => {
    const { fixture, list, navigate } = await setup();
    navigate.mockClear();

    list.toggleFavoritesOnly();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { favorites: '1' },
      replaceUrl: true,
    });

    navigate.mockClear();
    list.toggleFavoritesOnly();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: {},
      replaceUrl: true,
    });
  });

  it('rewrites the URL after a filter chip is removed and sorts a multi-class list', async () => {
    const { fixture, list, navigate } = await setup();
    list.selectedClasses.set(new Set(['mammal', 'bird']));
    list.selectedHabitats.set(new Set(['forest']));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { class: 'bird,mammal', habitat: 'forest' },
      replaceUrl: true,
    });

    navigate.mockClear();
    const habitat = list.activeFilters().find((item) => item.type === 'habitat')!;
    list.removeFilter(habitat);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { class: 'bird,mammal' },
      replaceUrl: true,
    });
  });
});
