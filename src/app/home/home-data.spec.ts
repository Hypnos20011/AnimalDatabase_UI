import { Animal } from '../animal-model/animal.model';
import { TopSearch } from '../animal-model/top-search.model';
import {
  classCounts,
  habitatCounts,
  mapTopSearchCards,
  rangeAreaCounts,
  riskBadge,
} from './home-data';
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
    thumbnail: null,
    status: 'approved',
    ...patch,
  } as unknown as Animal;
}

describe('home data selectors', () => {
  it('orders at-risk animals by threat level and then English name', () => {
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

    expect(mostAtRisk(animals).map((item) => item.id)).toEqual([5, 3, 2, 1]);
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

    expect(tiniestAnimals(animals).map((item) => item.id)).toEqual([4, 2, 1, 5]);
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

    expect(tiniestByWingspan(animals).map((item) => item.id)).toEqual([12, 15, 3, 1, 7, 14, 5, 4]);
    expect(tiniestAnimals(animals).map((item) => item.id)).toEqual([2, 3]);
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

    expect(tiniestByLegSpan(animals).map((item) => item.id)).toEqual([3, 2, 1, 4]);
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

    expect(longestLivedAnimals(animals).map((item) => item.id)).toEqual([2, 1, 6, 3]);
  });

  it('returns empty theme selections for empty input', () => {
    expect(mostAtRisk([])).toEqual([]);
    expect(tiniestAnimals([])).toEqual([]);
    expect(tiniestByLegSpan([])).toEqual([]);
    expect(tiniestByWingspan([])).toEqual([]);
    expect(longestLivedAnimals([])).toEqual([]);
  });

  it('counts unique classes and habitats across public animals', () => {
    const animals = [
      animal(1, {
        taxonomicClass: 'bird',
        habitatTypes: ['forest', 'ocean', 'coral reef', 'urban'],
      }),
      animal(2, { taxonomicClass: 'mammal', habitatTypes: ['forest', 'forest'] }),
      animal(3, { taxonomicClass: 'bird', habitatTypes: ['ocean'], status: 'rejected' }),
    ];

    expect(classCounts(animals)).toEqual([
      { value: 'bird', count: 1 },
      { value: 'mammal', count: 1 },
    ]);
    expect(habitatCounts(animals)).toEqual([
      { value: 'coral reef', count: 1 },
      { value: 'forest', count: 2 },
      { value: 'ocean', count: 1 },
      { value: 'urban', count: 1 },
    ]);
  });

  it('trims class and habitat values and drops blanks from public counts', () => {
    const animals = [
      animal(1, { taxonomicClass: '  bird  ', habitatTypes: ['  forest  ', ''] }),
      animal(2, { taxonomicClass: '   ', habitatTypes: ['   '] }),
      animal(3, { taxonomicClass: 'bird', habitatTypes: ['forest'] }),
    ];

    expect(classCounts(animals)).toEqual([{ value: 'bird', count: 2 }]);
    expect(habitatCounts(animals)).toEqual([{ value: 'forest', count: 2 }]);
  });

  it('counts unique range areas across public animals', () => {
    const animals = [
      animal(1, { rangeAreas: ['africa', 'africa', 'indian ocean'] }),
      animal(2, { rangeAreas: ['AFRICA'] }),
      animal(3, { rangeAreas: ['asia'], status: 'rejected' }),
    ];

    expect(rangeAreaCounts(animals)).toEqual([
      { value: 'africa', count: 2 },
      { value: 'indian ocean', count: 1 },
    ]);
  });

  it('maps top searches to catalog animals, drops unknown ids and reranks gaps', () => {
    const searches: TopSearch[] = [
      {
        animalId: 99,
        commonName: 'Missing',
        thumbnailUrl: '/missing.jpg',
        thumbnail: null,
        searchCount: 20,
      },
      {
        animalId: 2,
        commonName: 'English name',
        thumbnailUrl: '/fallback.jpg',
        thumbnail: null,
        searchCount: 10,
      },
      {
        animalId: 1,
        commonName: 'Old name',
        thumbnailUrl: null,
        thumbnail: null,
        searchCount: 8,
      },
    ];
    const catalog = [
      animal(1, { commonName: 'Catalog one', thumbnailUrl: '/one.jpg' }),
      animal(2, { commonName: 'Catalog two', thumbnailUrl: null }),
    ];

    expect(mapTopSearchCards(searches, catalog)).toEqual([
      {
        animal: {
          id: 2,
          commonName: 'Catalog two',
          thumbnailUrl: '/fallback.jpg',
          thumbnail: null,
        },
        searchCount: 10,
        rank: 1,
      },
      {
        animal: {
          id: 1,
          commonName: 'Catalog one',
          thumbnailUrl: '/one.jpg',
          thumbnail: null,
        },
        searchCount: 8,
        rank: 2,
      },
    ]);
  });

  it('returns fewer than three mapped top searches for the low state', () => {
    const searches: TopSearch[] = [
      { animalId: 1, commonName: 'One', thumbnailUrl: null, thumbnail: null, searchCount: 2 },
      {
        animalId: 99,
        commonName: 'Missing',
        thumbnailUrl: null,
        thumbnail: null,
        searchCount: 1,
      },
    ];

    expect(mapTopSearchCards(searches, [animal(1)])).toHaveLength(1);
  });

  it('drops pending and rejected catalog animals from top searches', () => {
    const searches: TopSearch[] = [
      { animalId: 2, commonName: 'Hidden', thumbnailUrl: null, thumbnail: null, searchCount: 9 },
      { animalId: 3, commonName: 'Rejected', thumbnailUrl: null, thumbnail: null, searchCount: 8 },
      { animalId: 1, commonName: 'Public', thumbnailUrl: null, thumbnail: null, searchCount: 7 },
    ];
    const catalog = [
      animal(1, { commonName: 'Public okapi' }),
      animal(2, { commonName: 'Pending okapi', status: 'pending' }),
      animal(3, { commonName: 'Rejected okapi', status: 'rejected' }),
    ];

    expect(mapTopSearchCards(searches, catalog)).toEqual([
      {
        animal: {
          id: 1,
          commonName: 'Public okapi',
          thumbnailUrl: null,
          thumbnail: null,
        },
        searchCount: 7,
        rank: 1,
      },
    ]);
  });

  it('falls back to the search name and photo when the catalog values are blank', () => {
    const searches: TopSearch[] = [
      {
        animalId: 1,
        commonName: 'Search name',
        thumbnailUrl: '/search.jpg',
        thumbnail: null,
        searchCount: 4,
      },
    ];
    const catalog = [animal(1, { commonName: '   ', thumbnailUrl: null })];

    expect(mapTopSearchCards(searches, catalog)).toEqual([
      {
        animal: {
          id: 1,
          commonName: 'Search name',
          thumbnailUrl: '/search.jpg',
          thumbnail: null,
        },
        searchCount: 4,
        rank: 1,
      },
    ]);
  });

  it('uses the search thumbnail object and catalog focus when the catalog photo is missing', () => {
    const searchThumbnail = {
      src: '/media/search-960.webp',
      srcset: '/media/search-960.webp 960w',
      width: 960,
      height: 640,
    };
    const catalogThumbnail = {
      src: '/media/catalog-960.webp',
      srcset: '/media/catalog-960.webp 960w',
      width: 960,
      height: 640,
    };
    const searches: TopSearch[] = [
      {
        animalId: 1,
        commonName: 'Search name',
        thumbnailUrl: '/search.jpg',
        thumbnail: searchThumbnail,
        searchCount: 4,
      },
      {
        animalId: 2,
        commonName: 'Catalog photo',
        thumbnailUrl: '/search-two.jpg',
        thumbnail: searchThumbnail,
        searchCount: 3,
      },
    ];
    const catalog = [
      animal(1, {
        commonName: 'Catalog one',
        thumbnailUrl: null,
        thumbnail: null,
        thumbnailFocusX: 20,
        thumbnailFocusY: 80,
      }),
      animal(2, {
        commonName: 'Catalog two',
        thumbnailUrl: '/catalog.jpg',
        thumbnail: catalogThumbnail,
        thumbnailFocusX: 40,
        thumbnailFocusY: 60,
      }),
    ];

    expect(mapTopSearchCards(searches, catalog)).toEqual([
      {
        animal: {
          id: 1,
          commonName: 'Catalog one',
          thumbnailUrl: '/search.jpg',
          thumbnail: searchThumbnail,
          thumbnailFocusX: 20,
          thumbnailFocusY: 80,
        },
        searchCount: 4,
        rank: 1,
      },
      {
        animal: {
          id: 2,
          commonName: 'Catalog two',
          thumbnailUrl: '/catalog.jpg',
          thumbnail: catalogThumbnail,
          thumbnailFocusX: 40,
          thumbnailFocusY: 60,
        },
        searchCount: 3,
        rank: 2,
      },
    ]);
  });

  it('keeps the first top-search rank when the same animal is listed twice', () => {
    const searches: TopSearch[] = [
      { animalId: 1, commonName: 'One', thumbnailUrl: null, thumbnail: null, searchCount: 5 },
      { animalId: 1, commonName: 'One again', thumbnailUrl: null, thumbnail: null, searchCount: 4 },
      { animalId: 2, commonName: 'Two', thumbnailUrl: null, thumbnail: null, searchCount: 3 },
    ];

    expect(
      mapTopSearchCards(searches, [animal(1), animal(2)]).map((card) => card.animal.id),
    ).toEqual([1, 2]);
    expect(mapTopSearchCards(searches, [animal(1), animal(2)]).map((card) => card.rank)).toEqual([
      1, 2,
    ]);
  });
});
