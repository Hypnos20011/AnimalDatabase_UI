import { Animal } from '../animal-model/animal.model';
import { TopSearch } from '../animal-model/top-search.model';
import { classCounts, habitatCounts, mapTopSearchCards, riskBadge } from './home-data';
import {
  longestLivedAnimals,
  mostAtRisk,
  tiniestAnimals,
  tiniestByLegSpan,
  tiniestByWingspan,
} from './themes';

function animal(id: number, patch: Partial<Animal> = {}): Animal {
  return {
    id,
    commonName: `Animal ${id}`,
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
    thumbnailUrl: null,
    status: 'approved',
    ...patch,
  } as unknown as Animal;
}

describe('home data selectors', () => {
  it('orders at-risk animals by threat level and then localized name', () => {
    const animals = [
      animal(1, { commonName: 'Okapi', iucnStatus: 'endangered' }),
      animal(2, { commonName: 'Aye-aye', iucnStatus: 'critically endangered' }),
      animal(3, { commonName: 'Axolotl', iucnStatus: 'critically endangered' }),
      animal(4, { iucnStatus: 'least concern' }),
      animal(5, { commonName: 'Dodo', iucnStatus: 'extinct in the wild' }),
      animal(6, { iucnStatus: 'vulnerable' }),
      animal(7, { iucnStatus: 'vulnerable', status: 'pending' }),
      animal(8, { iucnStatus: 'endangered', status: 'pending' }),
    ];

    expect(mostAtRisk(animals, 'en').map((item) => item.id)).toEqual([5, 3, 2, 1]);
    expect(riskBadge(animals[0])).toBe('EN');
  });

  it('sorts available lengths smallest first and includes 150 mm but not 151 mm', () => {
    const animals = [
      animal(1, { lengthMmMax: null, lengthMmMin: 120 }),
      animal(2, { lengthMmMax: 80, lengthMmMin: 50 }),
      animal(3),
      animal(4, { lengthMmMax: 80, commonName: 'Aardvark' }),
      animal(5, { lengthMmMax: 150 }),
      animal(6, { lengthMmMax: 151 }),
      animal(7, { lengthMmMax: Number.NaN }),
    ];

    expect(tiniestAnimals(animals, 'en').map((item) => item.id)).toEqual([4, 2, 1, 5]);
  });

  it('selects public tiny wingspans by upper bound without mixing in body lengths', () => {
    const animals = [
      animal(1, { commonName: 'Privet hawk moth', wingspanMmMin: 90, wingspanMmMax: 120 }),
      animal(2, { commonName: 'Length only', lengthMmMax: 60 }),
      animal(3, {
        commonName: 'Both measures',
        lengthMmMax: 70,
        wingspanMmMin: 40,
        wingspanMmMax: 100,
      }),
      animal(14, { commonName: 'Moth', wingspanMmMax: 149 }),
      animal(7, { commonName: 'Moth', lengthMmMax: 151, wingspanMmMax: 149 }),
      animal(5, { commonName: 'Aardvark moth', wingspanMmMax: 150 }),
      animal(4, { commonName: 'Zebra moth', wingspanMmMax: 150 }),
      animal(6, { wingspanMmMax: 151 }),
      animal(15, { wingspanMmMin: 50 }),
      animal(8, { wingspanMmMin: 90, wingspanMmMax: 200 }),
      animal(9, { lengthMmMax: 1300, wingspanMmMin: 2250, wingspanMmMax: 2870 }),
      animal(10),
      animal(11, { wingspanMmMax: Number.NaN }),
      animal(12, { wingspanMmMax: 0 }),
      animal(13, { wingspanMmMax: 20, status: 'pending' }),
    ];

    expect(tiniestByWingspan(animals, 'en').map((item) => item.id)).toEqual([
      12, 15, 3, 1, 7, 14, 5, 4,
    ]);
    expect(tiniestAnimals(animals, 'en').map((item) => item.id)).toEqual([2, 3]);
  });

  it('selects public tiny leg spans by upper bound without mixing in other measures', () => {
    const animals = [
      animal(1, { legSpanMmMin: 120 }),
      animal(2, { legSpanMmMin: 50, legSpanMmMax: 80 }),
      animal(3, { commonName: 'Aardvark', legSpanMmMax: 80 }),
      animal(4, { legSpanMmMax: 150 }),
      animal(5, { legSpanMmMax: 151 }),
      animal(6),
      animal(7, { legSpanMmMax: Number.NaN }),
      animal(8, { legSpanMmMax: 20, status: 'pending' }),
      animal(9, { lengthMmMax: 60 }),
      animal(10, { wingspanMmMax: 40 }),
    ];

    expect(tiniestByLegSpan(animals, 'en').map((item) => item.id)).toEqual([3, 2, 1, 4]);
  });

  it('sorts longest lifespans first and includes 360 months but not 359 or 12', () => {
    const animals = [
      animal(1, { lifespanMonthsMax: 480 }),
      animal(2, { lifespanMonthsMax: 600 }),
      animal(3, { commonName: 'Okapi', lifespanMonthsMin: 360 }),
      animal(4, { lifespanMonthsMax: 359 }),
      animal(5),
      animal(6, { commonName: 'Axolotl', lifespanMonthsMax: 360 }),
      animal(7, { lifespanMonthsMax: 12 }),
    ];

    expect(longestLivedAnimals(animals, 'en').map((item) => item.id)).toEqual([2, 1, 6, 3]);
  });

  it('returns empty theme selections for empty input', () => {
    expect(mostAtRisk([], 'en')).toEqual([]);
    expect(tiniestAnimals([], 'en')).toEqual([]);
    expect(tiniestByLegSpan([], 'en')).toEqual([]);
    expect(tiniestByWingspan([], 'en')).toEqual([]);
    expect(longestLivedAnimals([], 'en')).toEqual([]);
  });

  it('counts unique classes and habitats across public animals', () => {
    const animals = [
      animal(1, { taxonomicClass: 'bird', habitatTypes: ['forest', 'ocean'] }),
      animal(2, { taxonomicClass: 'mammal', habitatTypes: ['forest', 'forest'] }),
      animal(3, { taxonomicClass: 'bird', habitatTypes: ['ocean'], status: 'rejected' }),
    ];

    expect(classCounts(animals, 'en')).toEqual([
      { value: 'bird', count: 1 },
      { value: 'mammal', count: 1 },
    ]);
    expect(habitatCounts(animals, 'en')).toEqual([
      { value: 'forest', count: 2 },
      { value: 'ocean', count: 1 },
    ]);
  });

  it('maps top searches to localized catalog animals, drops unknown ids and reranks gaps', () => {
    const searches: TopSearch[] = [
      { animalId: 99, commonName: 'Missing', thumbnailUrl: '/missing.jpg', searchCount: 20 },
      { animalId: 2, commonName: 'English name', thumbnailUrl: '/fallback.jpg', searchCount: 10 },
      { animalId: 1, commonName: 'Old name', thumbnailUrl: null, searchCount: 8 },
    ];
    const catalog = [
      animal(1, { commonName: 'Localized one', thumbnailUrl: '/one.jpg' }),
      animal(2, { commonName: 'Localized two', thumbnailUrl: null }),
    ];

    expect(mapTopSearchCards(searches, catalog)).toEqual([
      {
        animal: { id: 2, commonName: 'Localized two', thumbnailUrl: '/fallback.jpg' },
        searchCount: 10,
        rank: 1,
      },
      {
        animal: { id: 1, commonName: 'Localized one', thumbnailUrl: '/one.jpg' },
        searchCount: 8,
        rank: 2,
      },
    ]);
  });

  it('returns fewer than three mapped top searches for the low state', () => {
    const searches: TopSearch[] = [
      { animalId: 1, commonName: 'One', thumbnailUrl: null, searchCount: 2 },
      { animalId: 99, commonName: 'Missing', thumbnailUrl: null, searchCount: 1 },
    ];

    expect(mapTopSearchCards(searches, [animal(1)])).toHaveLength(1);
  });
});
