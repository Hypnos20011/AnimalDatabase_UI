import { Animal } from '../animal-model/animal.model';
import { TopSearch } from '../animal-model/top-search.model';
import {
  classCounts,
  habitatCounts,
  longestLivedAnimals,
  mapTopSearchCards,
  mostAtRisk,
  riskBadge,
  tiniestAnimals,
} from './home-data';

function animal(id: number, patch: Partial<Animal> = {}): Animal {
  return {
    id,
    commonName: `Animal ${id}`,
    taxonomicClass: null,
    habitatTypes: [],
    iucnStatus: null,
    lengthMmMin: null,
    lengthMmMax: null,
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
      animal(5, { iucnStatus: 'vulnerable', status: 'pending' }),
    ];

    expect(mostAtRisk(animals, 'en').map((item) => item.id)).toEqual([3, 2, 1]);
    expect(riskBadge(animals[0])).toBe('EN');
  });

  it('sorts available lengths smallest first and leaves missing measurements out', () => {
    const animals = [
      animal(1, { lengthMmMax: null, lengthMmMin: 120 }),
      animal(2, { lengthMmMax: 80, lengthMmMin: 50 }),
      animal(3),
      animal(4, { lengthMmMax: 80, commonName: 'Aardvark' }),
    ];

    expect(tiniestAnimals(animals, 'en').map((item) => item.id)).toEqual([4, 2, 1]);
  });

  it('sorts longest lifespans first and ignores missing or under-year values', () => {
    const animals = [
      animal(1, { lifespanMonthsMax: 24 }),
      animal(2, { lifespanMonthsMax: 240 }),
      animal(3, { lifespanMonthsMin: 12 }),
      animal(4, { lifespanMonthsMax: 11 }),
      animal(5),
    ];

    expect(longestLivedAnimals(animals, 'en').map((item) => item.id)).toEqual([2, 1, 3]);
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
