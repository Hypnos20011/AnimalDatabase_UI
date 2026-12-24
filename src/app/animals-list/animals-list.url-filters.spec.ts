import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { provideLockedAdmin } from './animals-list-test-support';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';
import { FAVORITES_STORAGE } from './favorites.service';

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
  animal(1, 'Okapi', {
    taxonomicClass: 'mammal',
    habitatTypes: ['forest'],
    iucnStatus: 'Endangered',
    lengthMmMin: 100,
    lengthMmMax: 100,
    weightGramsMin: 1000,
    weightGramsMax: 1000,
  }),
  animal(2, 'Shoebill', {
    taxonomicClass: 'bird',
    habitatTypes: ['wetland'],
    iucnStatus: 'vulnerable',
    lengthMmMin: 99,
    lengthMmMax: 99,
    weightGramsMin: 999,
    weightGramsMax: 999,
  }),
  animal(3, 'Kiwi', {
    taxonomicClass: 'bird',
    habitatTypes: ['forest'],
    iucnStatus: 'least concern',
    lengthMmMin: 101,
    lengthMmMax: 101,
    weightGramsMin: 1001,
    weightGramsMax: 1001,
  }),
  animal(4, 'Mystery', {
    taxonomicClass: null,
    habitatTypes: [],
    iucnStatus: 'unknown',
  }),
];

describe('AnimalsList URL filters', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function setup(params: Record<string, string>, data: Animal[] = animals) {
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: of(convertToParamMap(params)),
            snapshot: { queryParamMap: convertToParamMap(params) },
          },
        },
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(data)) } },
        { provide: SearchService, useValue: { getTop: vi.fn(() => of([])), record: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  function names(list: AnimalsList): string[] {
    return list.filteredAnimals().map((entry) => entry.commonName);
  }

  it('filters the list from a shared search link, including a one-letter typo', async () => {
    const list = await setup({ q: 'okpai' });

    expect(list.query()).toBe('okpai');
    expect(names(list)).toEqual(['Okapi']);
  });

  it('applies a mixed-case status link and ignores unknown status values', async () => {
    const list = await setup({ status: 'ENDANGERED,unknown' });

    expect(list.selectedStatuses()).toEqual(new Set(['endangered']));
    expect(names(list)).toEqual(['Okapi']);
    expect(names(list)).not.toContain('Mystery');
  });

  it('treats length URL bounds as centimeters', async () => {
    const list = await setup({ lengthFrom: '10', lengthTo: '10' });

    expect(list.lengthFrom()).toBe(10);
    expect(list.lengthTo()).toBe(10);
    expect(names(list)).toEqual(['Okapi']);
  });

  it('treats weight URL bounds as kilograms', async () => {
    const list = await setup({ weightFrom: '1' });

    expect(list.weightFrom()).toBe(1);
    expect(names(list)).toEqual(['Okapi', 'Kiwi']);
  });

  it('combines class and habitat values from the same shared link', async () => {
    const list = await setup({ class: 'bird', habitat: 'forest' });

    expect(names(list)).toEqual(['Kiwi']);
  });

  it('combines search and habitat values from the same shared link', async () => {
    const list = await setup({ q: 'kiwi', habitat: 'forest' });

    expect(list.query()).toBe('kiwi');
    expect(list.selectedHabitats()).toEqual(new Set(['forest']));
    expect(names(list)).toEqual(['Kiwi']);
    expect(names(list)).not.toContain('Okapi');
  });

  it('shows every matching class from a multi-value shared link', async () => {
    const list = await setup({ class: 'bird,mammal' });

    expect(list.selectedClasses()).toEqual(new Set(['bird', 'mammal']));
    expect(names(list)).toEqual(['Okapi', 'Shoebill', 'Kiwi']);
    expect(names(list)).not.toContain('Mystery');
  });

  it('shows every matching habitat from a multi-value shared link', async () => {
    const list = await setup({ habitat: 'forest,wetland' });

    expect(list.selectedHabitats()).toEqual(new Set(['forest', 'wetland']));
    expect(names(list)).toEqual(['Okapi', 'Shoebill', 'Kiwi']);
    expect(names(list)).not.toContain('Mystery');
  });

  it('shows every matching status from a multi-value shared link', async () => {
    const list = await setup({ status: 'endangered,vulnerable' });

    expect(list.selectedStatuses()).toEqual(new Set(['endangered', 'vulnerable']));
    expect(names(list)).toEqual(['Okapi', 'Shoebill']);
    expect(names(list)).not.toContain('Kiwi');
    expect(names(list)).not.toContain('Mystery');
  });

  it('hides animals with unknown measurements from a shared length link', async () => {
    const list = await setup({ lengthFrom: '10' });

    expect(names(list)).toEqual(['Okapi', 'Kiwi']);
    expect(names(list)).not.toContain('Mystery');
    expect(names(list)).not.toContain('Shoebill');
  });

  it('shows only saved favorites from a favorites deep link', async () => {
    localStorage.setItem(
      FAVORITES_STORAGE,
      JSON.stringify([{ id: 3, commonName: 'Kiwi', starredAt: '2026-11-01T10:00:00.000Z' }]),
    );
    const list = await setup({ favorites: '1' });

    expect(list.favoritesOnly()).toBe(true);
    expect(names(list)).toEqual(['Kiwi']);
  });
});
