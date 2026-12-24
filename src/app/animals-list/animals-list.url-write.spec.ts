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
      options.navigate ?? (() => Promise.resolve(true)),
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

  it('writes class, sort and search changes into the shareable URL', async () => {
    const { fixture, list, navigate } = await setup();
    navigate.mockClear();

    list.selectedClasses.set(new Set(['bird']));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { class: 'bird' },
      replaceUrl: true,
    });

    list.sortBy.set('name-desc');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { class: 'bird', sort: 'name-desc' },
      replaceUrl: true,
    });

    list.query.set('kiwi');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { q: 'kiwi', class: 'bird', sort: 'name-desc' },
      replaceUrl: true,
    });
  });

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
});
