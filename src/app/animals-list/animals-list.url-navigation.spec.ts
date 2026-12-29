import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap, provideRouter } from '@angular/router';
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
    lengthMmMin: 100,
    lengthMmMax: 100,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: 1000,
    weightGramsMax: 1000,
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
  animal(1, 'Okapi', {
    taxonomicClass: 'mammal',
    habitatTypes: ['forest'],
    lengthMmMin: 200,
    lengthMmMax: 200,
  }),
  animal(2, 'Shoebill', {
    taxonomicClass: 'bird',
    habitatTypes: ['wetland'],
    lengthMmMin: 150,
    lengthMmMax: 150,
  }),
  animal(3, 'Kiwi', {
    taxonomicClass: 'bird',
    habitatTypes: ['forest'],
    lengthMmMin: 50,
    lengthMmMax: 50,
  }),
];

describe('AnimalsList URL navigation', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function setup(
    initial: Record<string, string> = {},
    prepare: (state: AnimalListState) => void = () => {},
  ) {
    const params = new Subject<ParamMap>();
    let snapshot = convertToParamMap(initial);
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: params.asObservable(),
            snapshot: {
              get queryParamMap() {
                return snapshot;
              },
            },
          },
        },
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(animals)) } },
        { provide: SearchService, useValue: { getTop: vi.fn(() => of([])), record: vi.fn() } },
      ],
    });
    prepare(TestBed.inject(AnimalListState));
    const fixture = TestBed.createComponent(AnimalsList);
    params.next(snapshot);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return {
      fixture,
      list: fixture.componentInstance,
      async go(next: Record<string, string>) {
        snapshot = convertToParamMap(next);
        params.next(snapshot);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
      },
    };
  }

  function names(list: AnimalsList): string[] {
    return list.filteredAnimals().map((entry) => entry.commonName);
  }

  it('applies query params that arrive after the first render', async () => {
    const params = new Subject<ParamMap>();
    const snapshot = convertToParamMap({ class: 'bird' });
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: params.asObservable(),
            snapshot: { queryParamMap: snapshot },
          },
        },
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(animals)) } },
        { provide: SearchService, useValue: { getTop: vi.fn(() => of([])), record: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(names(fixture.componentInstance)).toEqual(['Okapi', 'Shoebill', 'Kiwi']);

    params.next(snapshot);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedClasses()).toEqual(new Set(['bird']));
    expect(names(fixture.componentInstance)).toEqual(['Shoebill', 'Kiwi']);
  });

  it('replaces the visible animals when a later shared link changes the filters', async () => {
    const { list, go } = await setup({ class: 'bird' });

    expect(names(list)).toEqual(['Shoebill', 'Kiwi']);

    await go({ habitat: 'forest' });
    expect(list.selectedClasses().size).toBe(0);
    expect(list.selectedHabitats()).toEqual(new Set(['forest']));
    expect(names(list)).toEqual(['Okapi', 'Kiwi']);

    await go({ q: 'kiwi', class: 'bird' });
    expect(list.query()).toBe('kiwi');
    expect(list.selectedHabitats().size).toBe(0);
    expect(list.selectedClasses()).toEqual(new Set(['bird']));
    expect(names(list)).toEqual(['Kiwi']);
  });

  it('clears leftover search, sort and measurement bounds when a later shared link omits them', async () => {
    const { list, go } = await setup({
      q: 'okapi',
      sort: 'newest',
      lengthFrom: '10',
      weightFrom: '0.5',
    });

    expect(list.query()).toBe('okapi');
    expect(list.sortBy()).toBe('newest');
    expect(list.lengthFrom()).toBe(10);
    expect(list.weightFrom()).toBe(0.5);
    expect(names(list)).toEqual(['Okapi']);

    await go({ class: 'bird' });

    expect(list.query()).toBe('');
    expect(list.sortBy()).toBe('relevance');
    expect(list.lengthFrom()).toBeNull();
    expect(list.weightFrom()).toBeNull();
    expect(list.selectedClasses()).toEqual(new Set(['bird']));
    expect(names(list)).toEqual(['Shoebill', 'Kiwi']);
    expect(list.sortedAnimals().map((entry) => entry.commonName)).toEqual(['Kiwi', 'Shoebill']);
  });

  it('shows every animal when a later link has no filters', async () => {
    const { list, go } = await setup({ q: 'kiwi', class: 'bird', sort: 'newest' });

    expect(names(list)).toEqual(['Kiwi']);

    await go({});

    expect(list.query()).toBe('');
    expect(list.selectedClasses().size).toBe(0);
    expect(list.sortBy()).toBe('relevance');
    expect(names(list)).toEqual(['Okapi', 'Shoebill', 'Kiwi']);
  });

  it('drops filters kept from an earlier visit when the list opens without filters', async () => {
    const { list } = await setup({}, (state) => state.selectedClasses.set(new Set(['bird'])));

    expect(list.selectedClasses().size).toBe(0);
    expect(names(list)).toEqual(['Okapi', 'Shoebill', 'Kiwi']);
  });

  it('keeps the visible page and scroll position when the filters did not change', async () => {
    const { list } = await setup({}, (state) => {
      state.visibleCount.set(72);
      state.scrollY.set(900);
    });

    expect(list.visibleCount()).toBe(72);
    expect(TestBed.inject(AnimalListState).scrollY()).toBe(900);
  });

  it('resets the visible page when a later shared link changes the filters', async () => {
    const { list, go } = await setup({ class: 'bird' });

    list.visibleCount.set(72);
    await go({ habitat: 'forest' });

    expect(list.visibleCount()).toBe(36);
    expect(list.selectedHabitats()).toEqual(new Set(['forest']));
    expect(names(list)).toEqual(['Okapi', 'Kiwi']);
  });

  it('clears leftover class and search when a later favorites-only link omits them', async () => {
    localStorage.setItem(
      FAVORITES_STORAGE,
      JSON.stringify([{ id: 3, commonName: 'Kiwi', starredAt: '2026-11-01T10:00:00.000Z' }]),
    );
    const { list, go } = await setup({ q: 'okapi', class: 'mammal' });

    expect(names(list)).toEqual(['Okapi']);

    await go({ favorites: '1' });

    expect(list.query()).toBe('');
    expect(list.selectedClasses().size).toBe(0);
    expect(list.favoritesOnly()).toBe(true);
    expect(names(list)).toEqual(['Kiwi']);
  });
});
