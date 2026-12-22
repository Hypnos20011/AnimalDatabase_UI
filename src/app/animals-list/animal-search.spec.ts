import {
  SearchableAnimal,
  matchAnimal,
  matchHint,
  matchRank,
  normalizeText,
  suggestAnimals,
} from './animal-search';

const okapi: SearchableAnimal = {
  commonName: 'Okapi',
  scientificName: 'Okapia johnstoni',
  family: 'Giraffidae',
  habitatTypes: ['forest'],
  rangeRegion: 'Congo basin, Africa',
  rangeAreas: ['africa'],
  profile: 'A forest giraffe with zebra stripes.',
};

const tiger: SearchableAnimal = {
  commonName: 'Tiger',
  scientificName: 'Panthera tigris',
  family: 'Felidae',
  habitatTypes: ['tropical rainforest', 'grassland', 'savanna'],
  rangeRegion: 'Asia (India, Nepal, Russia / Siberia)',
  rangeAreas: ['asia'],
  profile: null,
};

const pangolin: SearchableAnimal = {
  commonName: 'Indian pangolin',
  scientificName: 'Manis crassicaudata',
  family: 'Manidae',
  habitatTypes: ['grassland', 'forest'],
  rangeRegion: 'Sri Lanka, Nilgiri mountains',
  rangeAreas: ['asia'],
  profile: null,
};

describe('normalizeText', () => {
  it('trims, lowercases and collapses whitespace', () => {
    expect(normalizeText('  Congo   Basin\n Africa ')).toBe('congo basin africa');
  });

  it('turns null and undefined into an empty string', () => {
    expect(normalizeText(null)).toBe('');
    expect(normalizeText(undefined)).toBe('');
  });
});

describe('matchAnimal', () => {
  it('matches the common name', () => {
    expect(matchAnimal(okapi, 'oka')).toEqual({
      name: true,
      habitat: false,
      range: false,
      description: false,
    });
  });

  it('matches the scientific name as a name match', () => {
    expect(matchAnimal(tiger, 'panthera')?.name).toBe(true);
  });

  it('matches the family as a name match', () => {
    expect(matchAnimal(okapi, 'giraffidae')?.name).toBe(true);
  });

  it('matches a one-letter typo in a name of four or more letters', () => {
    expect(matchAnimal(okapi, 'okpai')?.name).toBe(true);
    expect(matchAnimal(tiger, 'tigre')?.name).toBe(true);
  });

  it('does not fuzzy-match queries shorter than four letters', () => {
    expect(matchAnimal(okapi, 'okp')).toBeNull();
    expect(matchAnimal({ ...okapi, commonName: 'Emu' }, 'emo')).toBeNull();
  });

  it('allows one edit for short names and two edits only from seven letters', () => {
    const pangolinName: SearchableAnimal = { ...pangolin, commonName: 'Pangolin' };
    expect(matchAnimal(okapi, 'okapx')?.name).toBe(true);
    expect(matchAnimal(okapi, 'okaxx')).toBeNull();
    expect(matchAnimal(pangolinName, 'pangoxxn')?.name).toBe(true);
    expect(matchAnimal(pangolinName, 'pangoxxx')).toBeNull();
  });

  it('treats a swapped pair of letters as one edit', () => {
    expect(matchAnimal({ ...pangolin, commonName: 'Pangolin' }, 'pangloin')?.name).toBe(true);
  });

  it('fuzzy-matches a token inside a multi-word scientific name or family', () => {
    expect(matchAnimal(okapi, 'johnstonx')?.name).toBe(true);
    expect(matchAnimal(okapi, 'giraffidx')?.name).toBe(true);
  });

  it('does not fuzzy-match habitat, range or profile text', () => {
    expect(matchAnimal(okapi, 'forset')).toBeNull();
    expect(matchAnimal(okapi, 'zebrra')).toBeNull();
    expect(matchAnimal(okapi, 'afrcia')).toBeNull();
  });

  it('matches a habitat type by its display label', () => {
    expect(
      matchAnimal({ ...okapi, habitatTypes: ['coral reef'], profile: null }, 'coral reef'),
    ).toEqual({
      name: false,
      habitat: true,
      range: false,
      description: false,
    });
  });

  it('matches the range', () => {
    expect(matchAnimal(tiger, 'siberia')).toEqual({
      name: false,
      habitat: false,
      range: true,
      description: false,
    });
  });

  it('matches a range area by id or display label', () => {
    expect(matchAnimal(okapi, 'africa')?.range).toBe(true);
    expect(matchAnimal({ ...okapi, rangeRegion: null }, 'Africa')?.range).toBe(true);
  });

  it('still matches the profile text', () => {
    expect(matchAnimal(okapi, 'zebra')?.description).toBe(true);
  });

  it('returns null when nothing matches', () => {
    expect(matchAnimal(okapi, 'desert')).toBeNull();
  });

  it('returns null for an empty or blank query', () => {
    expect(matchAnimal(okapi, '')).toBeNull();
    expect(matchAnimal(okapi, '   ')).toBeNull();
  });

  it('normalizes case and whitespace in query and fields', () => {
    expect(matchAnimal(okapi, '  CONGO   basin ')?.range).toBe(true);
    expect(
      matchAnimal({ ...okapi, habitatTypes: ['tropical rainforest'] }, '  TROPICAL   rainforest')
        ?.habitat,
    ).toBe(true);
  });

  it('copes with missing fields', () => {
    const bare: SearchableAnimal = {
      commonName: 'Blobfish',
      scientificName: null,
      family: null,
      habitatTypes: [],
      rangeRegion: null,
      rangeAreas: [],
      profile: null,
    };
    expect(matchAnimal(bare, 'deep')).toBeNull();
    expect(matchAnimal(bare, 'blob')?.name).toBe(true);
  });

  it('does not search free-text habitat prose', () => {
    expect(
      matchAnimal(
        { ...okapi, habitatTypes: [], habitat: 'coral reef' } as SearchableAnimal,
        'coral reef',
      ),
    ).toBeNull();
  });
});

describe('ranking', () => {
  it('ranks name above habitat above range above description', () => {
    const name = matchRank(matchAnimal(okapi, 'okapi'));
    const habitat = matchRank(matchAnimal(okapi, 'forest'));
    const range = matchRank(matchAnimal(okapi, 'africa'));
    const description = matchRank(matchAnimal(okapi, 'zebra'));
    expect(name).toBeLessThan(habitat);
    expect(habitat).toBeLessThan(range);
    expect(range).toBeLessThan(description);
  });

  it('sorts a name match before habitat-only matches for the same query', () => {
    const animals = [tiger, pangolin, { ...okapi, commonName: 'Grassland okapi' }];
    const ranked = animals
      .map((animal) => ({ animal, rank: matchRank(matchAnimal(animal, 'grassland')) }))
      .sort((a, b) => a.rank - b.rank || a.animal.commonName.localeCompare(b.animal.commonName))
      .map((entry) => entry.animal.commonName);
    expect(ranked).toEqual(['Grassland okapi', 'Indian pangolin', 'Tiger']);
  });

  it('gives every animal the same rank when there is no query', () => {
    expect(matchRank(null)).toBe(0);
    expect(matchRank(undefined)).toBe(0);
  });
});

describe('matchHint', () => {
  it('shows no hint for name matches', () => {
    expect(matchHint(matchAnimal({ ...okapi, habitatTypes: ['forest'] }, 'okapi'))).toBeNull();
  });

  it('names the habitat, the range or both', () => {
    expect(matchHint(matchAnimal(okapi, 'forest'))).toBe('Matches habitat');
    expect(matchHint(matchAnimal(okapi, 'congo'))).toBe('Matches range');
    expect(matchHint(matchAnimal({ ...okapi, rangeRegion: 'forest of the Congo' }, 'forest'))).toBe(
      'Matches habitat and range',
    );
  });

  it('shows no hint for description-only matches or no query', () => {
    expect(matchHint(matchAnimal(okapi, 'zebra'))).toBeNull();
    expect(matchHint(null)).toBeNull();
  });
});

describe('suggestAnimals', () => {
  it('requires two normalized characters', () => {
    expect(suggestAnimals([okapi], 'o')).toEqual([]);
    expect(suggestAnimals([okapi], '   ')).toEqual([]);
  });

  it('matches common and scientific names with normalized case and spaces', () => {
    expect(suggestAnimals([okapi, tiger], '  OKAPI  ')).toEqual([okapi]);
    expect(suggestAnimals([okapi, tiger], 'panthera')).toEqual([tiger]);
    expect(suggestAnimals([okapi, tiger], 'giraffidae')).toEqual([okapi]);
    expect(suggestAnimals([okapi, tiger], 'okpai')).toEqual([okapi]);
  });

  it('excludes habitat-only, range-only and description-only matches', () => {
    expect(suggestAnimals([okapi, tiger], 'forest')).toEqual([]);
    expect(suggestAnimals([okapi, tiger], 'siberia')).toEqual([]);
    expect(suggestAnimals([okapi, tiger], 'zebra')).toEqual([]);
  });

  it('preserves the input order and caps results at eight', () => {
    const animals = Array.from({ length: 10 }, (_, index) => ({
      ...okapi,
      commonName: `Animal ${index}`,
    }));

    expect(suggestAnimals(animals, 'animal')).toEqual(animals.slice(0, 8));
    expect(suggestAnimals(animals, 'animal', 3)).toEqual(animals.slice(0, 3));
  });
});
