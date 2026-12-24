import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { provideLockedAdmin } from './animals-list-test-support';
import { AnimalsList } from './animals-list';
import { SearchService } from './search.service';

function animal(
  id: number,
  commonName: string,
  lengthMm: number | null,
  weightGrams: number | null,
): Animal {
  return {
    id,
    commonName,
    scientificName: null,
    family: null,
    taxonomicClass: 'mammal',
    lengthMmMin: lengthMm,
    lengthMmMax: lengthMm,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: weightGrams,
    weightGramsMax: weightGrams,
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
  } as unknown as Animal;
}

const animals = [
  animal(1, 'Okapi', 100, 1000),
  animal(2, 'Shoebill', 250, 4000),
  animal(3, 'Zero', 0, 0),
  animal(4, 'Kiwi', 50, 900),
];

describe('AnimalsList URL sort and bounds', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function setup(params: Record<string, string>) {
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
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(animals)) } },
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
    return list.sortedAnimals().map((entry) => entry.commonName);
  }

  it('reorders the list from a shared length sort link', async () => {
    const list = await setup({ sort: 'length-asc' });

    expect(list.sortBy()).toBe('length-asc');
    expect(names(list)).toEqual(['Zero', 'Kiwi', 'Okapi', 'Shoebill']);
  });

  it('reorders the list from a shared newest sort link', async () => {
    const list = await setup({ sort: 'newest' });

    expect(list.sortBy()).toBe('newest');
    expect(names(list)).toEqual(['Kiwi', 'Zero', 'Shoebill', 'Okapi']);
  });

  it('reorders the list from a shared name sort link', async () => {
    const list = await setup({ sort: 'name-desc' });

    expect(list.sortBy()).toBe('name-desc');
    expect(names(list)).toEqual(['Zero', 'Shoebill', 'Okapi', 'Kiwi']);
  });

  it('reorders the list from a shared name-asc sort link', async () => {
    const list = await setup({ sort: 'name-asc' });

    expect(list.sortBy()).toBe('name-asc');
    expect(names(list)).toEqual(['Kiwi', 'Okapi', 'Shoebill', 'Zero']);
  });

  it('reorders the list from a shared length-desc sort link', async () => {
    const list = await setup({ sort: 'length-desc' });

    expect(list.sortBy()).toBe('length-desc');
    expect(names(list)).toEqual(['Shoebill', 'Okapi', 'Kiwi', 'Zero']);
  });

  it('reorders the list from a shared weight sort link', async () => {
    const list = await setup({ sort: 'weight-desc' });

    expect(list.sortBy()).toBe('weight-desc');
    expect(names(list)).toEqual(['Shoebill', 'Okapi', 'Kiwi', 'Zero']);
  });

  it('keeps a zero length bound from the URL and hides longer animals', async () => {
    const list = await setup({ lengthTo: '0' });

    expect(list.lengthTo()).toBe(0);
    expect(names(list)).toEqual(['Zero']);
  });

  it('treats a shared weight upper bound as kilograms', async () => {
    const list = await setup({ weightTo: '1' });

    expect(list.weightTo()).toBe(1);
    expect(names(list)).toEqual(['Kiwi', 'Okapi', 'Zero']);
  });

  it('shows no animals when a shared length range is reversed', async () => {
    const list = await setup({ lengthFrom: '20', lengthTo: '10' });

    expect(list.lengthFrom()).toBe(20);
    expect(list.lengthTo()).toBe(10);
    expect(names(list)).toEqual([]);
  });
});
