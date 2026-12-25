import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { QUIZ_FACT_LIST, QuizFact } from './quiz-facts';
import { dataQuestionKey, dataQuestionText, dataReveal } from './quiz-data-questions';
import {
  buildDailyPlan,
  buildFactRound,
  buildPhotoRound,
  buildRoundPlan,
  hasPhoto,
  matchesFilter,
  matchFactAnimal,
  mulberry32,
  pickChoices,
  Quiz,
  QUIZ_BEST_STORAGE,
  QUIZ_DAILY_ROUNDS,
  QUIZ_DAILY_STORAGE,
  QUIZ_FACTS,
  QUIZ_MISSED_STORAGE,
  QUIZ_RANDOM,
  QUIZ_ROUND_LENGTH,
  quizDateKey,
  quizScoreTitle,
  readBestStreak,
  readDailyBest,
  readMissedIds,
  seedFromDate,
  sharesHabitatType,
  shuffle,
} from './quiz';

function testFact(commonName: string): QuizFact {
  return {
    scientificName: `Species ${commonName}`,
    commonName,
    question: `Which fact matches ${commonName}?`,
    fact: `${commonName} fact.`,
  };
}

const testFacts = [
  'Okapi',
  'Axolotl',
  'Aye-aye',
  'Shoebill',
  'Tapir',
  'Lion',
  'Wolf',
  'Kiwi',
  'Cheetah',
  'Panda',
  'Falcon',
  'Cobra',
].map(testFact);

function animal(id: number, commonName: string, thumbnailUrl: string | null = null): Animal {
  return { id, commonName, thumbnailUrl } as Animal;
}

function classed(
  id: number,
  commonName: string,
  taxonomicClass: string,
  habitatType: string,
  thumbnailUrl: string | null = null,
): Animal {
  return { ...animal(id, commonName, thumbnailUrl), taxonomicClass, habitatTypes: [habitatType] };
}

const wild = [
  classed(1, 'Okapi', 'mammal', 'forest', 'https://example.org/okapi.jpg'),
  classed(2, 'Axolotl', 'amphibian', 'freshwater', 'https://example.org/axolotl.jpg'),
  classed(3, 'Aye-aye', 'mammal', 'forest'),
  classed(4, 'Shoebill', 'bird', 'wetland', 'https://example.org/shoebill.jpg'),
  classed(5, 'Tapir', 'mammal', 'forest'),
  classed(6, 'Lion', 'mammal', 'grassland', 'https://example.org/lion.jpg'),
  classed(7, 'Wolf', 'mammal', 'forest'),
];

const zoo = [
  animal(1, 'Okapi', 'https://example.org/okapi.jpg'),
  animal(2, 'Axolotl', 'https://example.org/axolotl.jpg'),
  animal(3, 'Aye-aye'),
  animal(4, 'Shoebill'),
  animal(5, 'Tapir'),
];

const photos = [
  animal(1, 'Okapi', 'https://example.org/okapi.jpg'),
  animal(2, 'Axolotl', 'https://example.org/axolotl.jpg'),
  animal(3, 'Aye-aye', 'https://example.org/aye.jpg'),
  animal(4, 'Shoebill', 'https://example.org/shoebill.jpg'),
  animal(5, 'Tapir', 'https://example.org/tapir.jpg'),
  animal(6, 'Lion', 'https://example.org/lion.jpg'),
  animal(7, 'Wolf', 'https://example.org/wolf.jpg'),
  animal(8, 'Kiwi', 'https://example.org/kiwi.jpg'),
  animal(9, 'Cheetah', 'https://example.org/cheetah.jpg'),
  animal(10, 'Panda', 'https://example.org/panda.jpg'),
  animal(11, 'Falcon', 'https://example.org/falcon.jpg'),
  animal(12, 'Cobra', 'https://example.org/cobra.jpg'),
];

function dataQuestionAnimals(): Animal[] {
  const classes = ['mammal', 'bird', 'reptile', 'amphibian', 'fish', 'invertebrate'];
  const habitats = [
    'forest',
    'tropical rainforest',
    'grassland',
    'savanna',
    'desert',
    'mountains',
    'wetland',
    'freshwater',
    'ocean',
    'deep sea',
    'underground',
  ];
  const statuses = [
    'least concern',
    'near threatened',
    'vulnerable',
    'endangered',
    'critically endangered',
  ];
  return Array.from({ length: 36 }, (_, index) => {
    const id = index + 1;
    const lengthMin = id === 1 ? 15000 : id === 2 ? 1 : 100 + id * 40;
    const weightMin = id === 1 ? 1_000_000 : id === 2 ? 1 : 1000 + id * 400;
    const lifespanMin = id === 1 ? 12000 : id === 2 ? 1 : 24 + id * 2;
    return {
      ...animal(
        id,
        testFacts[index]?.commonName ?? `Quiz animal ${id}`,
        `https://example.org/${id}.jpg`,
      ),
      scientificName: `Test species ${id}`,
      taxonomicClass: classes[index % classes.length],
      habitatTypes: [habitats[index % habitats.length]],
      habitat: '',
      iucnStatus: statuses[index % statuses.length],
      lengthMmMin: lengthMin,
      lengthMmMax: id === 1 ? 18000 : id === 2 ? 2 : lengthMin + 20,
      weightGramsMin: weightMin,
      weightGramsMax: id === 1 ? 1_200_000 : id === 2 ? 2 : weightMin + 200,
      lifespanMonthsMin: lifespanMin,
      lifespanMonthsMax: id === 1 ? 15000 : id === 2 ? 2 : lifespanMin + 12,
    } as Animal;
  });
}

const liveCatalog = [
  'Ambystoma mexicanum',
  'Daubentonia madagascariensis',
  'Mungos mungo',
  'Otocyon megalotis',
  'Arctictis binturong',
  'Psychrolutes marcidus',
  'Neofelis nebulosa',
  'Grimpoteuthis',
  'Casuarius bennetti',
  'Conger conger',
  'Enchelycore anatina',
  'Vulpes zerda',
  'Hyalinobatrachium fleischmanni',
  'Gavialis gangeticus',
  'Archispirostreptus gigas',
  'Myrmecophaga tridactyla',
  'Narcine entemedor',
  'Acerodon jubatus',
  'Heteropoda maxima',
  'Phyllobates terribilis',
  'Hapalochlaena lunulata',
  'Madoqua guentheri',
  'Harpia harpyja',
  'Dosidicus gigas',
  'Ratufa indica',
  'Manis crassicaudata',
  'Hottentotta tamulus',
  'Macrocheira kaempferi',
  'Phycodurus eques',
  'Pardofelis marmorata',
  'Chelus fimbriata',
  'Heterocephalus glaber',
  'Pachydactylus rangei',
  'Sciurillus pusillus',
  'Aulacorhynchus prasinus',
  'Tamandua mexicana',
  'Okapia johnstoni',
  'Solenostomus paradoxus',
  'Chrysopelea paradisi',
  'Scolopendra gigantea',
  'Chlamyphorus truncatus',
  'Ornithorhynchus anatinus',
  'Sphinx ligustri',
  'Petaurista alborufus',
  'Solenostomus cyanopterus',
  'Balaeniceps rex',
  'Tachyglossus aculeatus',
  'Cyclopes',
  'Casuarius casuarius',
  'Tamandua tetradactyla',
  'Condylura cristata',
  'Galeopterus variegatus',
  'Nycticebus coucang',
  'Sarcophilus harrisii',
  'Cassiopea',
  'Nasua narica',
  'Heteroconger luteolus',
  'Inia geoffrensis',
  'Monodon monoceros',
  'Strigops habroptilus',
  'Apteryx',
  'Cryptoprocta ferox',
  'Saiga tatarica',
  'Nasalis larvatus',
  'Opisthocomus hoazin',
  'Synodontis nigriventris',
  'Varanus komodoensis',
];

describe('curated facts', () => {
  it('has one reviewed English question and fact string for each animal', () => {
    expect(QUIZ_FACT_LIST).toHaveLength(44);
    const names = new Set<string>();
    for (const fact of QUIZ_FACT_LIST) {
      expect(Object.keys(fact).sort()).toEqual([
        'commonName',
        'fact',
        'question',
        'scientificName',
      ]);
      expect(names.has(fact.scientificName)).toBe(false);
      names.add(fact.scientificName);
      expect(typeof fact.question).toBe('string');
      expect(typeof fact.fact).toBe('string');
      expect(fact.question.trim().length).toBeGreaterThan(10);
      expect(fact.fact.trim().length).toBeGreaterThan(10);
    }
  });

  it('links at least 30 facts to the known live catalog', () => {
    const animals = liveCatalog.map(
      (scientificName, index) =>
        ({
          id: index + 1,
          commonName: `Animal ${index}`,
          scientificName,
          thumbnailUrl: 'x',
        }) as Animal,
    );
    const matched = QUIZ_FACT_LIST.filter((fact) => matchFactAnimal(fact, animals));
    expect(matched.length).toBe(QUIZ_FACT_LIST.length);
    expect(matched.length).toBeGreaterThanOrEqual(44);
    const dolphin = QUIZ_FACT_LIST.find((fact) => fact.scientificName === 'Inia geoffrensis')!;
    expect(matchFactAnimal(dolphin, animals)?.scientificName).toBe('Inia geoffrensis');
    const komodo = QUIZ_FACT_LIST.find((fact) => fact.scientificName === 'Varanus komodoensis')!;
    expect(matchFactAnimal(komodo, animals)?.scientificName).toBe('Varanus komodoensis');
    expect(komodo.commonName).toBe('Komodo dragon');
  });
});

describe('buildFactRound', () => {
  const ids = (animals: Animal[]) => animals.map((a) => a.id).sort();

  it('picks a matching fact and three other names, with or without a photo', () => {
    const round = buildFactRound(testFacts, zoo, () => 0)!;

    expect(round.answer.commonName).toBe('Okapi');
    expect(round.fact?.commonName).toBe('Okapi');
    expect(round.kind).toBe('fact');
    expect(round.choices).toHaveLength(4);
    expect(round.choices).toContain(round.answer);
    expect(new Set(round.choices.map((a) => a.commonName)).size).toBe(4);
    expect(
      buildFactRound(
        testFacts,
        zoo.map((a) => ({ ...a, thumbnailUrl: null })),
        () => 0,
      ),
    ).not.toBeNull();
  });

  it('prefers same-class distractors across random seeds', () => {
    const scorpion = classed(8, 'Scorpion', 'invertebrate', 'desert');
    const pool = [...wild, scorpion];

    for (const seed of [1, 7, 42, 2026]) {
      const round = buildFactRound([testFacts[0]], pool, mulberry32(seed))!;
      expect(round.choices).toHaveLength(4);
      expect(round.choices.map((choice) => choice.commonName)).toContain('Okapi');
      expect(
        round.choices
          .filter((choice) => choice.id !== round.answer.id)
          .every((choice) => choice.taxonomicClass === 'mammal'),
      ).toBe(true);
    }
  });

  it('prefers the answer habitat before other habitats, then falls back within its class', () => {
    const enoughForest = buildFactRound([testFacts[0]], wild, mulberry32(5))!;
    expect(enoughForest.choices.map((choice) => choice.id).sort()).toEqual([1, 3, 5, 7]);

    const limitedForest = [wild[0], wild[2], wild[4], wild[5], wild[3]];
    const fallback = buildFactRound([testFacts[0]], limitedForest, mulberry32(8))!;
    expect(fallback.choices.map((choice) => choice.id).sort()).toEqual([1, 3, 5, 6]);
  });

  it('fills from other classes when the answer class has too few animals', () => {
    const round = buildFactRound([testFacts[1]], wild, mulberry32(19))!;

    expect(round.answer.id).toBe(2);
    expect(round.choices).toHaveLength(4);
    expect(new Set(round.choices.map((choice) => choice.commonName)).size).toBe(4);
    expect(
      round.choices
        .filter((choice) => choice.id !== round.answer.id)
        .every((choice) => choice.taxonomicClass !== 'amphibian'),
    ).toBe(true);
  });

  it('uses the whole named pool when class or habitat metadata is missing', () => {
    for (const taxonomicClass of [null, undefined, ' ']) {
      const answer = { ...wild[0], taxonomicClass, habitatTypes: [' '] } as Animal;
      const pool = [
        answer,
        classed(8, 'Forest mammal', 'mammal', 'forest'),
        classed(9, 'Grassland mammal', 'mammal', 'grassland'),
        classed(10, 'Bird', 'bird', 'wetland'),
      ];
      const choices = pickChoices(answer, pool, mulberry32(23));

      expect(choices).toHaveLength(4);
      expect(choices?.map((choice) => choice.commonName)).toContain('Bird');
    }
  });

  it('treats a blank answer habitat as missing and still prefers its class', () => {
    const answer = { ...wild[0], habitatTypes: [' '] };
    const pool = [
      answer,
      classed(8, 'Grassland mammal', 'mammal', 'grassland'),
      classed(9, 'Scorpion', 'invertebrate', 'desert'),
      classed(10, 'Bird', 'bird', 'wetland'),
    ];
    const choices = pickChoices(answer, pool, mulberry32(29));

    expect(choices).toHaveLength(4);
    expect(choices?.map((choice) => choice.commonName)).toContain('Grassland mammal');
  });

  it('matches a scientific name before the common name', () => {
    const latin = {
      ...zoo[0],
      commonName: 'Okapi DE',
      scientificName: 'Okapia johnstoni',
    } as Animal;
    const fact = {
      ...testFacts[0],
      scientificName: 'Okapia johnstoni',
      commonName: 'Okapi',
    };
    expect(matchFactAnimal(fact, [latin])?.id).toBe(latin.id);
    expect(
      matchFactAnimal(testFacts[0], [{ ...zoo[0], commonName: 'Something else' } as Animal]),
    ).toBeNull();
  });

  it('matches a genus-only fact to a species in that genus', () => {
    const kiwi = {
      ...animal(8, 'Brown kiwi'),
      scientificName: 'Apteryx australis',
    } as Animal;
    const fact = {
      scientificName: 'Apteryx',
      commonName: 'Kiwi',
      question: 'Which bird has its nostrils at the tip of a long bill?',
      fact: 'Relative to its body, it lays one of the largest eggs of any bird.',
    };

    expect(matchFactAnimal(fact, [kiwi])?.id).toBe(kiwi.id);
    expect(
      matchFactAnimal(fact, [{ ...kiwi, scientificName: 'Apteryxoides kiwi' } as Animal]),
    ).toBeNull();
  });

  it('does not treat a two-part scientific name as a genus prefix', () => {
    const fact = {
      ...testFacts[0],
      scientificName: 'Okapia johnstoni',
      commonName: 'Okapi',
    };
    const longer = {
      ...zoo[0],
      scientificName: 'Okapia johnstoni extra',
      commonName: 'Something else',
    } as Animal;

    expect(matchFactAnimal(fact, [longer])).toBeNull();
  });

  it('falls back to the common name when scientific names do not match', () => {
    const renamed = {
      ...zoo[0],
      scientificName: 'Other name',
      commonName: 'Okapi',
    } as Animal;

    expect(matchFactAnimal(testFacts[0], [renamed])?.id).toBe(renamed.id);
  });

  it('matches scientific and common names without regard to case or accents', () => {
    const fact = {
      ...testFacts[0],
      scientificName: 'Okapia johnstoni',
      commonName: 'Okapi',
    };
    const scientific = {
      ...zoo[0],
      commonName: 'Something else',
      scientificName: 'OKAPIA JOHNSTONÍ',
    } as Animal;
    const common = {
      ...zoo[0],
      commonName: 'Okápi',
      scientificName: 'Other name',
    } as Animal;

    expect(matchFactAnimal(fact, [scientific])?.id).toBe(scientific.id);
    expect(matchFactAnimal(fact, [common])?.id).toBe(common.id);
  });

  it('never uses the same name twice', () => {
    const twins = [
      animal(1, 'Okapi', 'x'),
      animal(2, ' okapi '),
      animal(3, 'A'),
      animal(4, 'B'),
      animal(5, 'C'),
    ];
    for (const r of [0, 0.3, 0.6, 0.99]) {
      expect(ids(buildFactRound(testFacts, twins, () => r)!.choices)).not.toContain(2);
    }
  });

  it('avoids the last answer when it can', () => {
    expect(buildFactRound(testFacts, zoo, () => 0, new Set([1]))!.answer.id).toBe(2);
  });

  it('needs four different names and a matching fact', () => {
    expect(buildFactRound(testFacts, zoo.slice(0, 3))).toBeNull();
    expect(buildFactRound([], zoo)).toBeNull();
    expect(buildFactRound(testFacts, [])).toBeNull();
  });

  it('shuffles without losing items', () => {
    expect(shuffle([1, 2, 3, 4], () => 0)).toEqual([2, 3, 4, 1]);
    expect(shuffle([1, 2, 3, 4], () => 0.999)).toEqual([1, 2, 3, 4]);
  });
});

describe('buildPhotoRound', () => {
  it('picks a photographed answer and includes its matching curated fact when available', () => {
    const scorpion = classed(
      8,
      'Scorpion',
      'invertebrate',
      'desert',
      'https://example.org/scorpion.jpg',
    );
    const round = buildPhotoRound(testFacts, [...wild, scorpion], () => 0)!;

    expect(round.kind).toBe('photo');
    expect(round.answer.thumbnailUrl).toBeTruthy();
    expect(round.fact?.commonName).toBe(round.answer.commonName);
    expect(round.choices).toHaveLength(4);
    expect(round.choices).toContain(round.answer);
    expect(new Set(round.choices.map((choice) => choice.commonName)).size).toBe(4);
    expect(
      round.choices
        .filter((choice) => choice.id !== round.answer.id)
        .every((choice) => choice.taxonomicClass === round.answer.taxonomicClass),
    ).toBe(true);
  });

  it('supports an answer without a curated fact and respects avoidance when possible', () => {
    const first = buildPhotoRound([], photos, () => 0)!;
    expect(first.fact).toBeNull();

    const avoided = buildPhotoRound(testFacts, photos, () => 0, new Set([photos[0].id]))!;
    expect(avoided.answer.id).not.toBe(photos[0].id);
    const allAvoided = buildPhotoRound(
      testFacts,
      photos,
      () => 0,
      new Set(photos.map((item) => item.id)),
    );
    expect(allAvoided).not.toBeNull();
  });

  it('ignores whitespace-only photo URLs when choosing a photographed answer', () => {
    expect(hasPhoto({ thumbnailUrl: '   ' } as Animal)).toBe(false);
    expect(hasPhoto({ thumbnailUrl: 'https://example.org/okapi.jpg' } as Animal)).toBe(true);
    expect(
      buildPhotoRound(
        testFacts,
        photos.slice(0, 4).map((item) => ({ ...item, thumbnailUrl: '   ' })),
      ),
    ).toBeNull();

    const mixed = [...photos.slice(0, 3), { ...photos[3], thumbnailUrl: '   ' }];
    for (const seed of [1, 7, 42]) {
      const round = buildPhotoRound(testFacts, mixed, mulberry32(seed))!;
      expect(round.answer.thumbnailUrl?.trim()).toBeTruthy();
      expect(round.answer.id).not.toBe(photos[3].id);
    }
  });

  it('returns null when no photo candidates or fewer than four distinct names are available', () => {
    expect(
      buildPhotoRound(
        testFacts,
        wild.map((item) => ({ ...item, thumbnailUrl: null })),
      ),
    ).toBeNull();
    expect(buildPhotoRound(testFacts, photos.slice(0, 3))).toBeNull();
    expect(buildPhotoRound(testFacts, [])).toBeNull();
  });
});

describe('quiz helpers', () => {
  afterEach(() => localStorage.clear());

  it('matches animals by class and habitat', () => {
    const okapi = wild[0];
    expect(matchesFilter(okapi, { taxonomicClass: '', habitatType: '' })).toBe(true);
    expect(matchesFilter(okapi, { taxonomicClass: 'mammal', habitatType: '' })).toBe(true);
    expect(matchesFilter(okapi, { taxonomicClass: 'mammal', habitatType: 'forest' })).toBe(true);
    expect(matchesFilter(okapi, { taxonomicClass: 'bird', habitatType: '' })).toBe(false);
    expect(matchesFilter(okapi, { taxonomicClass: '', habitatType: 'ocean' })).toBe(false);
  });

  it('matches multi-type habitats after trimming and case normalization', () => {
    const okapi = { ...wild[0], habitatTypes: [' Forest ', 'OCEAN'] };
    expect(matchesFilter(okapi, { taxonomicClass: '', habitatType: 'ocean' })).toBe(true);
    expect(matchesFilter(okapi, { taxonomicClass: '', habitatType: '  FOREST ' })).toBe(true);
    expect(matchesFilter(okapi, { taxonomicClass: '', habitatType: 'deep sea' })).toBe(false);
  });

  it('checks whether two animals share a normalized habitat type', () => {
    expect(
      sharesHabitatType({ habitatTypes: [' Forest ', 'ocean'] }, { habitatTypes: ['FOREST'] }),
    ).toBe(true);
    expect(
      sharesHabitatType({ habitatTypes: ['forest', ' OCEAN '] }, { habitatTypes: ['ocean'] }),
    ).toBe(true);
    expect(sharesHabitatType({ habitatTypes: ['forest'] }, { habitatTypes: ['deep sea'] })).toBe(
      false,
    );
    expect(sharesHabitatType({ habitatTypes: [] }, { habitatTypes: ['forest'] })).toBe(false);
    expect(sharesHabitatType({ habitatTypes: [' ', ''] }, { habitatTypes: [' '] })).toBe(false);
  });

  it('prioritizes same-class animals sharing any normalized habitat and distinct names', () => {
    const answer = {
      ...classed(20, 'Answer', 'mammal', 'forest'),
      habitatTypes: ['forest', ' OCEAN '],
    };
    const coastal = classed(21, 'Coastal', ' MAMMAL ', 'ocean');
    const forest = classed(22, 'Forest', 'mammal', ' FOREST ');
    const duplicate = classed(23, ' coastal ', 'mammal', 'grassland');
    const grassland = classed(24, 'Grassland', 'mammal', 'grassland');
    const bird = classed(25, 'Bird', 'bird', 'ocean');
    const shared = classed(26, 'Another coastal', 'mammal', ' OCEAN ');
    const pool = [answer, coastal, forest, duplicate, grassland, bird];

    const ids = (choices: Animal[] | null) =>
      choices!.map((choice) => choice.id).sort((a, b) => a - b);
    for (const seed of [1, 7, 42]) {
      expect(ids(pickChoices(answer, [...pool, shared], mulberry32(seed)))).toEqual([
        20, 21, 22, 26,
      ]);
      expect(ids(pickChoices(answer, pool, mulberry32(seed)))).toEqual([20, 21, 22, 24]);
    }
  });

  it('prefers same-class distractors when the answer has no usable habitats', () => {
    const sameClass = [
      classed(21, 'Coastal', 'mammal', 'ocean'),
      classed(22, 'Forest', 'mammal', 'forest'),
      classed(23, 'Grassland', 'mammal', 'grassland'),
    ];
    const bird = classed(24, 'Bird', 'bird', 'ocean');
    for (const habitatTypes of [[], [' ', '']]) {
      const answer = { ...classed(20, 'Answer', 'mammal', 'forest'), habitatTypes };
      const choices = pickChoices(answer, [answer, bird, ...sameClass], mulberry32(4))!;
      expect(choices.map((choice) => choice.id).sort((a, b) => a - b)).toEqual([20, 21, 22, 23]);
    }
  });

  it('returns no choices when the answer has no usable common name', () => {
    const answer = { ...wild[0], commonName: '  ' } as Animal;
    expect(pickChoices(answer, wild, mulberry32(4))).toBeNull();
  });

  it('reads only a positive whole best streak', () => {
    expect(readBestStreak()).toBe(0);
    localStorage.setItem(QUIZ_BEST_STORAGE, '5');
    expect(readBestStreak()).toBe(5);
    for (const bad of ['abc', '-2', '1.5', '']) {
      localStorage.setItem(QUIZ_BEST_STORAGE, bad);
      expect(readBestStreak()).toBe(0);
    }
  });

  it('reads missed animal ids from storage', () => {
    expect(readMissedIds()).toEqual([]);
    localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify([3, 1, 3, 0, -2, 'x', 1.5, 2]));
    expect(readMissedIds()).toEqual([3, 1, 2]);
    localStorage.setItem(QUIZ_MISSED_STORAGE, '{');
    expect(readMissedIds()).toEqual([]);
    localStorage.setItem(QUIZ_MISSED_STORAGE, '"nope"');
    expect(readMissedIds()).toEqual([]);
  });

  it('starts from empty quiz storage when localStorage cannot be read', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(readBestStreak()).toBe(0);
    expect(readMissedIds()).toEqual([]);
    expect(readDailyBest('2026-12-24')).toBeNull();
    getItem.mockRestore();
  });
});

describe('daily challenge helpers', () => {
  afterEach(() => localStorage.clear());

  const many = photos;

  it('builds unique alternating rounds up to the requested count and prefers unused answers', () => {
    const plan = buildRoundPlan(testFacts, many, mulberry32(42), 10, new Set([1, 2]));

    expect(plan).toHaveLength(10);
    expect(plan.map((round) => round.kind)).toEqual([
      'fact',
      'photo',
      'fact',
      'photo',
      'fact',
      'photo',
      'fact',
      'photo',
      'fact',
      'photo',
    ]);
    expect(new Set(plan.map((round) => round.answer.id)).size).toBe(10);
    expect(plan.every((round) => ![1, 2].includes(round.answer.id))).toBe(true);
    expect(plan.every((round) => round.data === null)).toBe(true);
  });

  it('inserts feasible, unique data rounds at third slots across 400 independent seeds', () => {
    const animals = dataQuestionAnimals();
    const expectedKinds = [
      'fact',
      'photo',
      'data',
      'photo',
      'fact',
      'data',
      'fact',
      'photo',
      'data',
      'photo',
    ];

    for (let seed = 0; seed < 400; seed++) {
      const plan = buildRoundPlan(testFacts, animals, mulberry32(seed), 10);
      const dataRounds = plan.filter((round) => round.kind === 'data');

      expect(plan.map((round) => round.kind)).toEqual(expectedKinds);
      expect(new Set(plan.map((round) => round.answer.id)).size).toBe(10);
      expect(dataRounds).toHaveLength(3);
      expect(new Set(dataRounds.map((round) => dataQuestionKey(round.data!))).size).toBe(
        dataRounds.length,
      );
      for (const round of dataRounds) {
        expect(round.data).not.toBeNull();
        expect(round.choices).toHaveLength(4);
        expect(new Set(round.choices.map((choice) => choice.id)).size).toBe(4);
      }
    }

    const dailyA = buildDailyPlan(testFacts, animals, '2026-12-07')!;
    const dailyB = buildDailyPlan(testFacts, animals, '2026-12-07')!;
    expect(dailyA.map((round) => round.data && dataQuestionKey(round.data))).toEqual(
      dailyB.map((round) => round.data && dataQuestionKey(round.data)),
    );
    expect(dailyA.map((round) => round.choices.map((choice) => choice.id))).toEqual(
      dailyB.map((round) => round.choices.map((choice) => choice.id)),
    );
  }, 15_000);

  it('returns a shorter or empty open-play plan when the pool cannot support the requested count', () => {
    expect(buildRoundPlan(testFacts, many.slice(0, 7), mulberry32(1), 10)).toHaveLength(7);
    expect(buildRoundPlan(testFacts, [], mulberry32(1), 10)).toEqual([]);
    expect(buildRoundPlan(testFacts, many.slice(0, 3), mulberry32(1), 10)).toEqual([]);
  });

  it('falls back to the available kind while keeping answer choices unique', () => {
    const factsOnly = buildRoundPlan(
      testFacts,
      many.map((item) => ({ ...item, thumbnailUrl: null })),
      mulberry32(5),
      10,
    );
    const photosOnly = buildRoundPlan([], many, mulberry32(5), 10);

    expect(factsOnly).toHaveLength(10);
    expect(factsOnly.every((round) => round.kind === 'fact')).toBe(true);
    expect(photosOnly).toHaveLength(10);
    expect(photosOnly.every((round) => round.kind === 'photo')).toBe(true);
    expect(new Set(photosOnly.map((round) => round.answer.id)).size).toBe(10);
  });

  it('uses the remaining question kind when the preferred kind has no unused answers', () => {
    const plan = buildRoundPlan(testFacts.slice(0, 1), many.slice(0, 6), () => 0, 10);
    expect(plan).toHaveLength(6);
    expect(plan[0].kind).toBe('fact');
    expect(plan.slice(1).every((round) => round.kind === 'photo')).toBe(true);
    expect(new Set(plan.map((round) => round.answer.id)).size).toBe(6);
  });

  it('builds the same plan for the same date and a different plan for another day', () => {
    const a = buildDailyPlan(testFacts, many, '2026-11-05')!;
    const b = buildDailyPlan(testFacts, many, '2026-11-05')!;
    const c = buildDailyPlan(testFacts, many, '2026-11-06')!;

    expect(a).toHaveLength(QUIZ_DAILY_ROUNDS);
    expect(a.map((round) => round.kind)).toEqual([
      'fact',
      'photo',
      'fact',
      'photo',
      'fact',
      'photo',
      'fact',
      'photo',
      'fact',
      'photo',
    ]);
    expect(a.map((round) => round.answer.id)).toEqual(b.map((round) => round.answer.id));
    expect(a.map((round) => round.kind)).toEqual(b.map((round) => round.kind));
    expect(a.map((round) => round.choices.map((choice) => choice.id))).toEqual(
      b.map((round) => round.choices.map((choice) => choice.id)),
    );
    expect(a.map((round) => round.answer.id)).not.toEqual(c.map((round) => round.answer.id));
    expect(new Set(a.map((round) => round.answer.id)).size).toBe(a.length);
  });

  it('needs enough matching facts for the daily length', () => {
    expect(buildDailyPlan(testFacts, many.slice(0, 4), '2026-11-05')).toBeNull();
  });

  it('fills alternating daily slots with the other kind when a kind is unavailable', () => {
    const factOnly = buildDailyPlan(
      testFacts,
      many.map((item) => ({ ...item, thumbnailUrl: null })),
      '2026-11-05',
    )!;
    const photoOnly = buildDailyPlan([], many, '2026-11-05')!;

    expect(factOnly.map((round) => round.kind)).toEqual(Array(QUIZ_DAILY_ROUNDS).fill('fact'));
    expect(photoOnly.map((round) => round.kind)).toEqual(Array(QUIZ_DAILY_ROUNDS).fill('photo'));
    expect(new Set(factOnly.map((round) => round.answer.id)).size).toBe(QUIZ_DAILY_ROUNDS);
    expect(new Set(photoOnly.map((round) => round.answer.id)).size).toBe(QUIZ_DAILY_ROUNDS);
  });

  it('seeds deterministically from the date key', () => {
    expect(seedFromDate('2026-11-05')).toBe(seedFromDate('2026-11-05'));
    expect(seedFromDate('2026-11-05')).not.toBe(seedFromDate('2026-11-06'));
    expect(mulberry32(1)()).toBe(mulberry32(1)());
  });

  it('formats Vienna calendar dates as YYYY-MM-DD', () => {
    expect(quizDateKey(new Date('2026-11-05T10:00:00+01:00'))).toBe('2026-11-05');
    expect(quizDateKey(new Date('2026-11-05T23:30:00+01:00'))).toBe('2026-11-05');
  });

  it("reads only today's daily best", () => {
    const today = quizDateKey();
    expect(readDailyBest(today)).toBeNull();
    localStorage.setItem(
      QUIZ_DAILY_STORAGE,
      JSON.stringify({ date: today, score: 4, streak: 3, total: QUIZ_DAILY_ROUNDS }),
    );
    expect(readDailyBest(today)).toEqual({
      date: today,
      score: 4,
      streak: 3,
      total: QUIZ_DAILY_ROUNDS,
    });
    localStorage.setItem(QUIZ_DAILY_STORAGE, JSON.stringify({ date: today, score: 4, streak: 3 }));
    expect(readDailyBest(today)).toBeNull();
    localStorage.setItem(
      QUIZ_DAILY_STORAGE,
      JSON.stringify({ date: today, score: 4, streak: 3, total: 5 }),
    );
    expect(readDailyBest(today)).toBeNull();
    localStorage.setItem(
      QUIZ_DAILY_STORAGE,
      JSON.stringify({ date: '1999-01-01', score: 5, streak: 5 }),
    );
    expect(readDailyBest(today)).toBeNull();
    localStorage.setItem(
      QUIZ_DAILY_STORAGE,
      JSON.stringify({ date: today, score: 'high', streak: 1, total: QUIZ_DAILY_ROUNDS }),
    );
    expect(readDailyBest(today)).toBeNull();
    localStorage.setItem(
      QUIZ_DAILY_STORAGE,
      JSON.stringify({ date: today, score: 4.5, streak: 1, total: QUIZ_DAILY_ROUNDS }),
    );
    expect(readDailyBest(today)).toBeNull();
    localStorage.setItem(
      QUIZ_DAILY_STORAGE,
      JSON.stringify({ date: today, score: 4, streak: -1, total: QUIZ_DAILY_ROUNDS }),
    );
    expect(readDailyBest(today)).toBeNull();
    localStorage.setItem(
      QUIZ_DAILY_STORAGE,
      JSON.stringify({ date: today, score: 4, total: QUIZ_DAILY_ROUNDS }),
    );
    expect(readDailyBest(today)).toBeNull();
    localStorage.setItem(QUIZ_DAILY_STORAGE, '{');
    expect(readDailyBest(today)).toBeNull();
  });
});
describe('quiz score title', () => {
  it('uses the agreed score bands', () => {
    expect([0, 3, 4, 5, 6, 7, 8, 9, 10].map(quizScoreTitle)).toEqual([
      'Keep exploring!',
      'Keep exploring!',
      'Not bad!',
      'Not bad!',
      'Well done!',
      'Well done!',
      'Amazing!',
      'Amazing!',
      'Perfect! You know your animals',
    ]);
  });
});

describe('Quiz', () => {
  beforeAll(() => {
    const prototype = HTMLDialogElement.prototype;
    prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function setup(getAll = vi.fn(() => of(zoo)), facts: readonly QuizFact[] = testFacts) {
    TestBed.configureTestingModule({
      imports: [Quiz],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll } },
        { provide: QUIZ_RANDOM, useValue: () => 0 },
        { provide: QUIZ_FACTS, useValue: facts },
      ],
    });
    const fixture = TestBed.createComponent(Quiz);
    const element = fixture.nativeElement as HTMLElement;
    const refresh = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await refresh();
    const choices = () => Array.from(element.querySelectorAll<HTMLButtonElement>('button.choice'));
    const choice = (name: string) => choices().find((b) => b.textContent!.includes(name))!;
    const stat = (name: string) =>
      element.querySelector(`[data-stat="${name}"]`)!.textContent!.trim();
    const photo = () => element.querySelector<HTMLImageElement>('.quiz-photo img')!;
    const practice = () => element.querySelector<HTMLButtonElement>('button.practice-missed');
    const prompt = () => element.querySelector('.quiz-prompt')!.textContent!.trim();
    const answerName = () => fixture.componentInstance.round()!.answer.commonName;
    return {
      fixture,
      element,
      refresh,
      choices,
      choice,
      stat,
      photo,
      practice,
      getAll,
      prompt,
      answerName,
    };
  }

  it('starts with a fact question and keeps its photo hidden until answered', async () => {
    const { fixture, element, choices, stat, getAll } = await setup();

    expect(getAll).toHaveBeenCalledWith();
    expect(getComputedStyle(fixture.nativeElement).maxWidth).toBe('1216px');
    expect(getComputedStyle(fixture.nativeElement).marginInline).toBe('auto');
    expect(getComputedStyle(element.querySelector('.quiz-score')!).flexWrap).toBe('wrap');
    expect(element.querySelector('h2')!.textContent).toBe('Fact quiz');
    expect(element.querySelector('.quiz-prompt')!.textContent).toBe('Which fact matches Okapi?');
    expect(element.querySelector('.quiz-kicker')!.textContent!.trim()).toBe('Fact question');
    expect(element.querySelector('button.show-solution')!.textContent!.trim()).toBe(
      'Show solution',
    );
    const photoSlot = element.querySelector<HTMLElement>('.quiz-photo-slot')!;
    const placeholder = photoSlot.querySelector<HTMLElement>('.quiz-photo-placeholder')!;
    const placeholderMark = placeholder.querySelector<HTMLElement>(
      '.quiz-photo-placeholder-mark',
    )!;
    const placeholderText = placeholder.querySelector<HTMLElement>(
      '.quiz-photo-placeholder-text',
    )!;
    const prompt = element.querySelector('.quiz-prompt')!;
    const choicesBlock = element.querySelector('.quiz-choices')!;
    expect(photoSlot.classList).toContain('quiz-photo-slot--pending');
    expect(placeholder.getAttribute('aria-hidden')).toBeNull();
    expect(placeholderText.textContent!.trim()).toBe('Answer to reveal the photo');
    expect(placeholder.textContent).not.toContain('Okapi');
    expect(placeholderMark.textContent).toBe('?');
    expect(placeholderMark.getAttribute('aria-hidden')).toBe('true');
    expect(photoSlot.querySelector('app-no-photo-placeholder')).toBeNull();
    expect(getComputedStyle(photoSlot).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(placeholderMark).width).toBe('104px');
    expect(getComputedStyle(placeholderMark).opacity).toBe('1');
    expect(photoSlot.querySelector('img')).toBeNull();
    expect(
      photoSlot.compareDocumentPosition(prompt) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      prompt.compareDocumentPosition(choicesBlock) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(element.querySelector('.fun-fact')).toBeNull();
    expect(choices().map((b) => b.querySelector('.choice-name')!.textContent)).toHaveLength(4);
    expect(choices().map((b) => b.querySelector('.key')!.textContent)).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);
    expect(choices().map((b) => b.getAttribute('aria-keyshortcuts'))).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);
    expect(stat('score')).toBe('0/0');
    expect(stat('streak')).toBe('0');
    expect(stat('best')).toBe('0');
    expect(element.querySelector('[data-round="progress"]')!.textContent).toContain(
      'Question 1 of 5',
    );
    const progressDots = Array.from(element.querySelectorAll<HTMLElement>('.quiz-progress-dot'));
    expect(progressDots).toHaveLength(5);
    expect(progressDots[0].getAttribute('aria-label')).toBe('Question 1 of 5');
    expect(progressDots[0].getAttribute('aria-current')).toBe('step');
    expect(progressDots[0].classList).toContain('quiz-progress-dot--current');
    expect(progressDots[1].classList).not.toContain('quiz-progress-dot--correct');
    expect(element.querySelector('.result')).toBeNull();
  });

  it('shows a neutral no-photo state after answering a fact question without a photo URL', async () => {
    const noPhotos = zoo.map((item) => ({ ...item, thumbnailUrl: null }));
    const { element, choice, refresh, answerName } = await setup(vi.fn(() => of(noPhotos)));

    expect(element.querySelector('.quiz-photo-placeholder')?.textContent).toContain(
      'Answer to reveal the photo',
    );
    expect(element.querySelector('app-no-photo-placeholder')).toBeNull();
    choice(answerName()).click();
    await refresh();

    expect(element.querySelector('.quiz-photo-placeholder')).toBeNull();
    expect(element.querySelector('app-no-photo-placeholder')?.textContent?.trim()).toBe(
      'No photo known yet',
    );
  });

  it('shows a neutral no-photo state when a revealed fact photo fails to load', async () => {
    const { element, choice, refresh, answerName } = await setup();

    choice(answerName()).click();
    await refresh();
    const image = element.querySelector<HTMLImageElement>('.quiz-photo-slot img')!;
    image.dispatchEvent(new Event('error'));
    await refresh();

    expect(element.querySelector('.quiz-photo-placeholder')).toBeNull();
    expect(element.querySelector('app-no-photo-placeholder')?.textContent?.trim()).toBe(
      'No photo known yet',
    );
  });

  it('does not show a placeholder on photo questions', async () => {
    const { fixture, element, refresh } = await setup(vi.fn(() => of(photos)));
    fixture.componentInstance.round.set(buildPhotoRound(testFacts, photos, () => 0)!);
    await refresh();

    expect(fixture.componentInstance.round()!.kind).toBe('photo');
    expect(element.querySelector('.quiz-photo-slot img')).not.toBeNull();
    expect(element.querySelector('.quiz-photo-placeholder')).toBeNull();
    expect(element.querySelector('app-no-photo-placeholder')).toBeNull();
  });

  it('uses self-hosted quiz photos then falls back before hiding a broken original', async () => {
    const { fixture, element, refresh } = await setup();
    const quiz = fixture.componentInstance;
    const baseRound = buildPhotoRound(testFacts, photos, () => 0)!;
    const media = {
      src: '/media/3f/example-960.webp',
      srcset: '/media/3f/example-480.webp 480w, /media/3f/example-960.webp 960w',
      width: 960,
      height: 640,
    };
    const url = 'https://upload.wikimedia.org/wikipedia/commons/3/3f/example.jpg';
    const answer = { ...baseRound.answer, thumbnailUrl: url, thumbnail: media };
    quiz.round.set({
      ...baseRound,
      answer,
      choices: baseRound.choices.map((choice) => (choice.id === answer.id ? answer : choice)),
    });
    await refresh();
    const image = () => element.querySelector<HTMLImageElement>('.quiz-photo img');

    expect(image()?.getAttribute('src')).toBe(media.src);
    expect(image()?.getAttribute('srcset')).toBe(media.srcset);
    expect(image()?.getAttribute('width')).toBe('960');
    expect(image()?.getAttribute('height')).toBe('640');
    expect(image()?.getAttribute('loading')).toBe('eager');
    expect(image()?.getAttribute('fetchpriority')).toBeNull();
    image()!.dispatchEvent(new Event('error'));
    await refresh();
    expect(image()?.getAttribute('src')).toBe(url);
    expect(image()?.getAttribute('srcset')).toContain('1280w');
    image()!.dispatchEvent(new Event('error'));
    await refresh();
    expect(image()).toBeNull();
  });

  it('shows a fixed data question and reveals the comparison after answering', async () => {
    const { fixture, element, choice, refresh, answerName } = await setup(
      vi.fn(() => of(dataQuestionAnimals())),
      [],
    );

    choice(answerName()).click();
    await refresh();
    element.querySelector<HTMLButtonElement>('button.next')!.click();
    await refresh();
    choice(answerName()).click();
    await refresh();
    element.querySelector<HTMLButtonElement>('button.next')!.click();
    await refresh();

    const round = fixture.componentInstance.round()!;
    expect(round.kind).toBe('data');
    expect(element.querySelector('.quiz-prompt')!.textContent!.trim()).toBe(
      dataQuestionText(round.data!),
    );
    expect(element.querySelector('.data-reveal')).toBeNull();
    expect(element.querySelector('.fun-fact')).toBeNull();
    expect(element.querySelector('.quiz-kicker')!.textContent!.trim()).toBe('Fact question');
    const placeholder = element.querySelector<HTMLElement>(
      '.quiz-photo-slot .quiz-photo-placeholder',
    )!;
    const placeholderText = placeholder.querySelector<HTMLElement>(
      '.quiz-photo-placeholder-text',
    )!;
    expect(placeholder.getAttribute('aria-hidden')).toBeNull();
    expect(placeholderText.textContent!.trim()).toBe('Answer to reveal the photo');
    expect(placeholder.textContent).not.toContain(round.answer.commonName);
    expect(
      placeholder.querySelector('.quiz-photo-placeholder-mark')?.getAttribute('aria-hidden'),
    ).toBe('true');
    expect(element.querySelector('.quiz-photo-slot img')).toBeNull();

    choice(answerName()).click();
    await refresh();

    const reveal = element.querySelector('.data-reveal')!;
    const expected = dataReveal(round)!;
    expect(reveal.querySelector('.data-reveal-answer')!.textContent!.trim()).toBe(
      `${expected.answer.name}: ${expected.answer.value}`,
    );
    expect(reveal.querySelector('.data-reveal-heading')!.textContent!.trim()).toBe('Others');
    expect(
      Array.from(reveal.querySelectorAll('.data-reveal-others li')).map((row) =>
        row.textContent!.trim(),
      ),
    ).toEqual(expected.others.map((other) => `${other.name}: ${other.value}`));
    expect(element.querySelector('.fun-fact')).toBeNull();
    expect(element.querySelector('.quiz-question-layout.result-card')).toBeNull();
    expect(element.querySelector('button.choice.is-correct .choice-mark--correct')).not.toBeNull();
    expect(element.querySelector('a.learn-more')!.textContent!.trim()).toBe('Read more');
    expect(element.querySelector('button.next')!.textContent!.trim()).toBe('Next question');
  });

  it('excludes pending and rejected animals from the quiz pool', async () => {
    const { element } = await setup(
      vi.fn(() =>
        of([
          ...zoo,
          { ...animal(6, 'Lion'), status: 'pending' as const },
          { ...animal(7, 'Wolf'), status: 'rejected' as const },
        ]),
      ),
    );

    expect(element.textContent).not.toContain('Lion');
    expect(element.textContent).not.toContain('Wolf');
  });

  it('reveals the photo and counts a right answer', async () => {
    const { element, choice, choices, stat, photo, refresh, answerName } = await setup();
    const photoSlot = element.querySelector<HTMLElement>('.quiz-photo-slot')!;
    const questionLayout = element.querySelector('.quiz-question-layout');
    const slotHeight = photoSlot.getBoundingClientRect().height;

    choice(answerName()).click();
    await refresh();

    const revealedPhoto = element.querySelector<HTMLImageElement>(
      '.quiz-photo-slot .quiz-photo img',
    )!;
    expect(element.querySelector('.quiz-photo-slot')).toBe(photoSlot);
    expect(element.querySelector('.quiz-question-layout')).toBe(questionLayout);
    expect(photoSlot.classList).not.toContain('quiz-photo-slot--pending');
    expect(photoSlot.getBoundingClientRect().height).toBe(slotHeight);
    expect(getComputedStyle(photoSlot).aspectRatio).toBe('3 / 2');
    expect(revealedPhoto.getAttribute('src')).toBe('https://example.org/okapi.jpg');
    expect(getComputedStyle(revealedPhoto).objectFit).toBe('contain');
    expect(parseFloat(getComputedStyle(photoSlot).maxHeight)).toBeLessThanOrEqual(
      Math.min(window.innerHeight * 0.68, 34 * 16) + 1,
    );
    expect(getComputedStyle(element.querySelector('.quiz-choices')!).marginBottom).toBe('16px');
    expect(getComputedStyle(element.querySelector('.quiz-feedback .result')!).marginTop).toBe(
      '16px',
    );
    expect(photo().alt).toBe('Okapi');
    expect(element.querySelector('.fun-fact-label')!.textContent!.trim()).toBe('Did you know?');
    expect(element.querySelector('.fun-fact')!.textContent).toContain('Okapi fact.');
    expect(element.querySelector('button.show-solution')).toBeNull();
    expect(element.querySelector('.result')!.textContent!.trim()).toBe('Correct! It is the Okapi.');
    expect(choice('Okapi').classList).toContain('is-correct');
    expect(choice('Okapi').querySelector('.choice-mark--correct')).not.toBeNull();
    expect(element.querySelector('.quiz-streak-flame')).not.toBeNull();
    expect(element.querySelector('.quiz-streak-flame')!.classList).toContain('is-popping');
    expect(choices().every((b) => b.disabled)).toBe(true);
    expect(
      getComputedStyle(choices().find((button) => !button.classList.contains('is-correct'))!)
        .opacity,
    ).toBe('1');
    expect(stat('score')).toBe('1/1');
    expect(stat('streak')).toBe('1');
    expect(stat('best')).toBe('1');
    expect(element.querySelector('a.learn-more')!.getAttribute('href')).toBe('/animals/1');
    expect(element.querySelector('a.learn-more')!.textContent!.trim()).toBe('Read more');
    expect(element.querySelector('button.next')!.textContent!.trim()).toBe('Next question');
    expect(document.activeElement).toBe(element.querySelector('button.next'));
  });

  it('opens quiz photos in a neutral lightbox and restores focus on Escape', async () => {
    const { fixture, element, refresh } = await setup();
    fixture.componentInstance.choose(fixture.componentInstance.round()!.answer);
    await refresh();
    const zoom = element.querySelector<HTMLButtonElement>('.quiz-photo-zoom')!;

    expect(zoom.getAttribute('aria-label')).toBe('Enlarge photo');
    zoom.click();
    await refresh();

    const dialog = element.querySelector<HTMLDialogElement>('dialog.lightbox')!;
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector<HTMLImageElement>('.lightbox-image')?.alt).toBe('Quiz photo');
    expect(dialog.querySelector('.lightbox-caption')).toBeNull();
    expect(dialog.querySelector('.lightbox-credit')).toBeNull();
    const accessibleContent = [
      dialog.textContent ?? '',
      ...Array.from(dialog.querySelectorAll<HTMLElement>('[aria-label], [title]')).flatMap(
        (node) => [node.getAttribute('aria-label') ?? '', node.getAttribute('title') ?? ''],
      ),
      ...Array.from(dialog.querySelectorAll<HTMLImageElement>('img')).map((image) => image.alt),
    ].join(' ');
    expect(accessibleContent).not.toContain(fixture.componentInstance.round()!.answer.commonName);
    const scientificName = fixture.componentInstance.round()!.answer.scientificName?.trim();
    if (scientificName) expect(accessibleContent).not.toContain(scientificName);
    dialog.dispatchEvent(new Event('cancel', { bubbles: true, cancelable: true }));
    await refresh();

    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(zoom);
  });

  it('keeps the fun fact copy unchanged for fact rounds', async () => {
    const { fixture, element, choice, refresh, answerName } = await setup();
    const expectedFact = fixture.componentInstance.round()!.fact!.fact;

    choice(answerName()).click();
    await refresh();

    expect(element.querySelector('.fun-fact-label')!.textContent!.trim()).toBe('Did you know?');
    expect(element.querySelector('.fun-fact')!.textContent).toContain(expectedFact);
    expect(element.querySelector('.data-reveal')).toBeNull();
  });

  it('returns to the quiz header when advancing from a scrolled result', async () => {
    const { element, choice, refresh, answerName } = await setup();
    choice(answerName()).click();
    await refresh();

    const previousScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 49 });
    try {
      element.querySelector<HTMLButtonElement>('button.next')!.click();
      await refresh();

      expect(scrollTo).toHaveBeenCalledWith(0, 0);
      expect(document.activeElement).toBe(element.querySelector('button.choice'));
    } finally {
      scrollTo.mockRestore();
      if (previousScrollY) {
        Object.defineProperty(window, 'scrollY', previousScrollY);
      } else {
        Reflect.deleteProperty(window, 'scrollY');
      }
    }
  });

  it('marks a wrong answer and resets the streak', async () => {
    const { element, choice, choices, stat, refresh, answerName } = await setup();
    choice(answerName()).click();
    await refresh();
    element.querySelector<HTMLButtonElement>('button.next')!.click();
    await refresh();

    const expected = answerName();
    const wrong = choices().find((b) => !b.textContent!.includes(expected))!;
    wrong.click();
    await refresh();

    expect(wrong.classList).toContain('is-wrong');
    expect(wrong.querySelector('.choice-mark--wrong')).not.toBeNull();
    expect(choice(expected).classList).toContain('is-correct');
    expect(choice(expected).querySelector('.choice-mark--correct')).not.toBeNull();
    const progressDots = element.querySelectorAll('.quiz-progress-dot');
    expect(progressDots[0].classList).toContain('quiz-progress-dot--correct');
    expect(progressDots[1].classList).toContain('quiz-progress-dot--wrong');
    expect(element.querySelector('.result')!.textContent).toContain(
      `Not quite. It is the ${expected}.`,
    );
    expect(stat('score')).toBe('1/2');
    expect(stat('streak')).toBe('0');
    expect(stat('best')).toBe('1');
  });

  it('alternates from a fact round to a photo round and back to a fact round', async () => {
    const { fixture, element, choice, choices, refresh, answerName } = await setup(
      vi.fn(() => of(photos)),
    );
    const photoSlot = element.querySelector<HTMLElement>('.quiz-photo-slot')!;
    const photoPrompt = element.querySelector('.quiz-prompt')!;
    const photoChoices = element.querySelector('.quiz-choices')!;
    expect(photoSlot.querySelector('.quiz-photo-placeholder')).not.toBeNull();
    expect(photoSlot.querySelector('img')).toBeNull();
    choice(answerName()).click();
    await refresh();
    expect(photoSlot.querySelector('.quiz-photo img')).not.toBeNull();

    element.querySelector<HTMLButtonElement>('button.next')!.click();
    await refresh();

    expect(element.querySelector('.quiz-prompt')!.textContent).toBe('Which animal is this?');
    expect(element.querySelector('.quiz-kicker')!.textContent!.trim()).toBe('Guess the animal');
    expect(element.querySelector<HTMLImageElement>('.quiz-photo img')!.alt).toBe(
      'Photo shown with this question',
    );
    expect(
      photoSlot.compareDocumentPosition(photoPrompt) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      photoPrompt.compareDocumentPosition(photoChoices) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(element.querySelector('.fun-fact')).toBeNull();
    expect(choices().some((b) => b.disabled)).toBe(false);
    expect(element.querySelector('.result')).toBeNull();
    expect(document.activeElement).toBe(choices()[0]);

    const photoFact = fixture.componentInstance.round()!.fact!.fact;
    choices()[0].click();
    await refresh();
    expect(element.querySelector('.fun-fact')!.textContent).toContain(photoFact);
    element.querySelector<HTMLButtonElement>('button.next')!.click();
    await refresh();
    expect(element.querySelector('.quiz-prompt')!.textContent).toMatch(/^Which fact matches .+\?$/);
    expect(photoSlot.querySelector('.quiz-photo-placeholder')).not.toBeNull();
    expect(photoSlot.querySelector('img')).toBeNull();
    choice(answerName()).click();
    await refresh();
    expect(photoSlot.querySelector<HTMLImageElement>('.quiz-photo img')?.alt).toBe(answerName());
  });

  it('uses each answer only once in a round', async () => {
    const { fixture, refresh } = await setup(vi.fn(() => of(photos)));
    const quiz = fixture.componentInstance;
    const seen: number[] = [];

    for (let index = 0; index < QUIZ_ROUND_LENGTH; index++) {
      const round = quiz.round()!;
      seen.push(round.answer.id);
      quiz.choose(round.answer);
      await refresh();
      quiz.next();
      await refresh();
    }

    expect(seen).toHaveLength(QUIZ_ROUND_LENGTH);
    expect(new Set(seen).size).toBe(QUIZ_ROUND_LENGTH);
    expect(quiz.finished()).toBe(true);
  });

  it('shows progress through a perfect round and starts another with fresh answers', async () => {
    const catalog = Array.from({ length: 24 }, (_, i) =>
      animal(i + 1, `Animal ${i + 1}`, `https://example.org/${i + 1}.jpg`),
    );
    const facts = catalog.map((item) => testFact(item.commonName));
    const { fixture, element, refresh } = await setup(
      vi.fn(() => of(catalog)),
      facts,
    );
    const quiz = fixture.componentInstance;
    const previous = new Set(quiz.plan()!.map((item) => item.answer.id));
    const progressDots = () =>
      Array.from(element.querySelectorAll<HTMLElement>('.quiz-progress-dot'));

    for (let i = 0; i < QUIZ_ROUND_LENGTH; i++) {
      expect(element.querySelector('[data-round="progress"]')!.textContent).toContain(
        `Question ${i + 1} of 10`,
      );
      expect(progressDots()).toHaveLength(10);
      expect(progressDots()[i].getAttribute('aria-current')).toBe('step');
      quiz.choose(quiz.round()!.answer);
      await refresh();
      expect(progressDots()[i].classList).toContain('quiz-progress-dot--correct');
      expect(progressDots()[i].getAttribute('aria-label')).toBe(
        `Question ${i + 1} of 10, answered correctly`,
      );
      if (i === 9)
        expect(element.querySelector('button.next')!.textContent).toContain('See results');
      quiz.next();
      await refresh();
    }

    expect(element.querySelector('.round-summary')!.textContent).toContain('10 of 10');
    expect(element.querySelector('#round-summary-title')!.textContent).toBe(
      'Perfect! You know your animals',
    );
    expect(element.querySelector('.round-summary')!.textContent).toContain(
      'Perfect round! Every answer was right.',
    );
    expect(element.querySelector<HTMLButtonElement>('.round-again')!.textContent!.trim()).toBe(
      'Play again',
    );
    expect(document.activeElement).toBe(element.querySelector('.quiz-round-done'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    expect(quiz.played()).toBe(10);
    element.querySelector<HTMLButtonElement>('.round-again')!.click();
    await refresh();
    expect(quiz.plan()).toHaveLength(10);
    expect(quiz.round()!.kind).toBe('fact');
    expect(quiz.plan()!.every((item) => !previous.has(item.answer.id))).toBe(true);
    expect(quiz.score()).toBe(0);
  });

  it('lists missed animals in order including a revealed solution', async () => {
    const { fixture, element, refresh } = await setup(vi.fn(() => of(photos)));
    const quiz = fixture.componentInstance;
    const missed: Animal[] = [];
    for (let i = 0; i < QUIZ_ROUND_LENGTH; i++) {
      const current = quiz.round()!;
      if (i === 1) {
        missed.push(current.answer);
        quiz.showSolution();
      } else if (i === 3) {
        missed.push(current.answer);
        quiz.choose(current.choices.find((choice) => choice.id !== current.answer.id)!);
      } else {
        quiz.choose(current.answer);
      }
      await refresh();
      quiz.next();
      await refresh();
    }
    const links = Array.from(element.querySelectorAll<HTMLAnchorElement>('.round-missed-list a'));
    expect(links.map((link) => link.textContent!.trim())).toEqual(missed.map((a) => a.commonName));
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      missed.map((a) => `/animals/${a.id}`),
    );
    expect(element.querySelector('.round-summary')!.textContent).toContain('8 of 10');
  });

  it('shows English progress, finish and perfect summary', async () => {
    const { fixture, element, refresh } = await setup();
    const quiz = fixture.componentInstance;
    expect(element.querySelector('[data-round="progress"]')!.textContent).toContain(
      'Question 1 of 5',
    );
    for (let i = 0; i < zoo.length; i++) {
      quiz.choose(quiz.round()!.answer);
      await refresh();
      if (i === zoo.length - 1) {
        expect(element.querySelector('button.next')!.textContent).toContain('See results');
      }
      quiz.next();
      await refresh();
    }
    expect(element.querySelector('.round-summary')!.textContent).toContain('Not bad!');
    expect(element.querySelector('.round-summary')!.textContent).toContain(
      'Perfect round! Every answer was right.',
    );
    quiz.restart();
    await refresh();
    expect(element.querySelector('[data-round="progress"]')!.textContent).toContain(
      'Question 1 of 5',
    );
    for (let i = 0; i < zoo.length - 1; i++) {
      quiz.choose(quiz.round()!.answer);
      quiz.next();
    }
    quiz.choose(quiz.round()!.answer);
    await refresh();
    expect(element.querySelector('button.next')!.textContent).toContain('See results');
  });

  it('uses only fact questions when no animal in the pool has a photo', async () => {
    const animals = zoo.map((item) => ({ ...item, thumbnailUrl: null }));
    const { element, choice, refresh, answerName } = await setup(vi.fn(() => of(animals)));

    expect(element.querySelector('.quiz-photo-slot .quiz-photo-placeholder')).not.toBeNull();
    expect(element.querySelector('.quiz-photo-slot img')).toBeNull();
    choice(answerName()).click();
    await refresh();
    element.querySelector<HTMLButtonElement>('button.next')!.click();
    await refresh();

    expect(element.querySelector('.quiz-prompt')!.textContent).toMatch(/^Which fact matches .+\?$/);
    expect(element.querySelector('.quiz-photo-slot .quiz-photo-placeholder')).not.toBeNull();
    expect(element.querySelector('.quiz-photo-slot img')).toBeNull();
  });

  it('uses photo questions without requiring curated facts', async () => {
    const { element, choices, refresh } = await setup(
      vi.fn(() => of(photos)),
      [],
    );

    expect(element.querySelector('.quiz-prompt')!.textContent).toBe('Which animal is this?');
    expect(element.querySelector<HTMLImageElement>('.quiz-photo img')!.alt).toBe(
      'Photo shown with this question',
    );
    expect(element.querySelector('.fun-fact')).toBeNull();
    choices()[0].click();
    await refresh();
    expect(element.querySelector('.result')).not.toBeNull();
    expect(element.querySelector('.fun-fact')).toBeNull();
    element.querySelector<HTMLButtonElement>('button.next')!.click();
    await refresh();
    expect(element.querySelector('.quiz-prompt')!.textContent).toBe('Which animal is this?');
  });

  it('reveals a photo-round solution as a miss without requiring a curated fact', async () => {
    const { fixture, element, stat, refresh } = await setup(
      vi.fn(() => of(photos)),
      [],
    );
    const answerId = fixture.componentInstance.round()!.answer.id;

    element.querySelector<HTMLButtonElement>('button.show-solution')!.click();
    await refresh();

    expect(element.querySelector('.result')!.textContent).toContain('It is the');
    expect(element.querySelector('.fun-fact')).toBeNull();
    expect(stat('score')).toBe('0/1');
    expect(JSON.parse(localStorage.getItem(QUIZ_MISSED_STORAGE)!)).toContain(answerId);
  });

  it('restarts with fact questions after restart and filter or practice changes', async () => {
    localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify(wild.map((item) => item.id)));
    const { fixture, element, answerName, choice, refresh } = await setup(vi.fn(() => of(wild)));
    const quiz = fixture.componentInstance;

    choice(answerName()).click();
    await refresh();
    quiz.next();
    await refresh();
    expect(quiz.round()?.kind).toBe('photo');

    quiz.restart();
    await refresh();
    expect(quiz.round()?.kind).toBe('fact');

    choice(answerName()).click();
    await refresh();
    quiz.next();
    await refresh();
    expect(quiz.round()?.kind).toBe('photo');

    quiz.setClassFilter('mammal');
    await refresh();
    expect(quiz.round()?.kind).toBe('fact');

    choice(answerName()).click();
    await refresh();
    quiz.next();
    await refresh();
    expect(quiz.round()?.kind).toBe('photo');
    quiz.setPracticeMode(true);
    await refresh();
    expect(quiz.round()?.kind).toBe('fact');
    expect(element.querySelector('.quiz-prompt')!.textContent).toMatch(/^Which fact/);
  });

  it('answers with all four number keys', async () => {
    const { element, choices, stat, refresh } = await setup();

    for (let key = 1; key <= 4; key++) {
      const selected = choices()[key - 1];
      document.dispatchEvent(new KeyboardEvent('keydown', { key: String(key) }));
      await refresh();

      expect(selected.classList.contains('is-correct') || selected.classList.contains('is-wrong')).toBe(
        true,
      );
      expect(stat('score')).toMatch(new RegExp(`/${key}$`));
      if (key < 4) {
        element.querySelector<HTMLButtonElement>('button.next')!.click();
        await refresh();
      }
    }
  });

  it('keeps the fact when the photo does not load', async () => {
    const { element, photo, choice, refresh, answerName } = await setup();
    choice(answerName()).click();
    await refresh();

    photo().dispatchEvent(new Event('error'));
    await refresh();

    const photoSlot = element.querySelector<HTMLElement>('.quiz-photo-slot')!;
    expect(photoSlot.querySelector('.quiz-photo-placeholder')).toBeNull();
    expect(photoSlot.querySelector('app-no-photo-placeholder')!.textContent!.trim()).toBe(
      'No photo known yet',
    );
    expect(photoSlot.querySelector('img')).toBeNull();
    expect(element.querySelector('.quiz-prompt')!.textContent).toBe('Which fact matches Okapi?');
    expect(element.querySelectorAll('button.choice')).toHaveLength(4);
  });

  it('keeps the same placeholder slot when there is no photo URL', async () => {
    const animalsWithoutPhotos = zoo.map((item) => ({ ...item, thumbnailUrl: null }));
    const { element, choice, refresh, answerName } = await setup(
      vi.fn(() => of(animalsWithoutPhotos)),
    );
    const photoSlot = element.querySelector<HTMLElement>('.quiz-photo-slot')!;

    expect(photoSlot.querySelector('.quiz-photo-placeholder')).not.toBeNull();
    choice(answerName()).click();
    await refresh();

    expect(element.querySelector('.quiz-photo-slot')).toBe(photoSlot);
    expect(photoSlot.querySelector('.quiz-photo-placeholder')).toBeNull();
    expect(photoSlot.querySelector('app-no-photo-placeholder')!.textContent!.trim()).toBe(
      'No photo known yet',
    );
    expect(photoSlot.querySelector('img')).toBeNull();
  });

  it('shows the answer and fun fact without scoring when the solution is revealed', async () => {
    const { element, stat, refresh } = await setup();

    element.querySelector<HTMLButtonElement>('button.show-solution')!.click();
    await refresh();

    expect(element.querySelector('.result')!.textContent!.trim()).toBe('It is the Okapi.');
    expect(element.querySelector<HTMLImageElement>('.quiz-photo-slot .quiz-photo img')!.alt).toBe(
      'Okapi',
    );
    expect(element.querySelector('.fun-fact')!.textContent).toContain('Okapi fact.');
    expect(stat('score')).toBe('0/1');
    expect(stat('streak')).toBe('0');
    expect(element.querySelector('button.choice.is-correct')!.textContent).toContain('Okapi');
    expect(element.querySelector('.quiz-progress-dot--wrong')).not.toBeNull();
  });

  it('starts over with a clean score', async () => {
    const { element, choice, stat, refresh, answerName } = await setup();
    choice(answerName()).click();
    await refresh();
    element.querySelector<HTMLButtonElement>('button.next')!.click();
    await refresh();
    choice(answerName()).click();
    await refresh();

    expect(element.querySelector('.quiz-streak-flame.is-popping')).not.toBeNull();
    element.querySelector<HTMLButtonElement>('button.restart')!.click();
    await refresh();

    expect(element.querySelector('.quiz-streak-flame.is-popping')).toBeNull();
    expect(stat('score')).toBe('0/0');
    expect(stat('streak')).toBe('0');
    expect(stat('best')).toBe('2');
  });

  it('explains when there are not enough animals', async () => {
    const { element } = await setup(vi.fn(() => of(zoo.slice(0, 3))));

    expect(element.querySelector('.state-message')!.textContent).toContain(
      'at least four animals and a fact',
    );
    expect(element.querySelector('button.choice')).toBeNull();
  });

  it('shows an error when the API is down', async () => {
    const { element } = await setup(vi.fn(() => throwError(() => new Error('down'))));

    expect(element.querySelector('[role="alert"]')!.textContent).toContain(
      'Could not load the quiz',
    );
  });

  describe('best streak', () => {
    it('restores the saved best streak', async () => {
      localStorage.setItem(QUIZ_BEST_STORAGE, '7');
      const { choice, stat, refresh, answerName } = await setup();

      expect(stat('best')).toBe('7');
      choice(answerName()).click();
      await refresh();

      expect(stat('streak')).toBe('1');
      expect(stat('best')).toBe('7');
      expect(localStorage.getItem(QUIZ_BEST_STORAGE)).toBe('7');
    });

    it('saves a new best streak and keeps it after a restart', async () => {
      localStorage.setItem(QUIZ_BEST_STORAGE, '1');
      const { element, choice, stat, refresh, answerName } = await setup();
      choice(answerName()).click();
      await refresh();
      expect(localStorage.getItem(QUIZ_BEST_STORAGE)).toBe('1');

      element.querySelector<HTMLButtonElement>('button.next')!.click();
      await refresh();
      choice(answerName()).click();
      await refresh();

      expect(stat('best')).toBe('2');
      expect(localStorage.getItem(QUIZ_BEST_STORAGE)).toBe('2');

      element.querySelector<HTMLButtonElement>('button.restart')!.click();
      await refresh();
      expect(stat('best')).toBe('2');
    });

    it('starts at zero when nothing is saved', async () => {
      const { choices, stat, refresh } = await setup();
      expect(stat('best')).toBe('0');

      choices()
        .find((b) => !b.textContent!.includes('Okapi'))!
        .click();
      await refresh();

      expect(stat('best')).toBe('0');
      expect(localStorage.getItem(QUIZ_BEST_STORAGE)).toBeNull();
    });

    it('keeps answering when quiz storage cannot be written', async () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('quota', 'QuotaExceededError');
      });
      const { choice, stat, refresh, answerName } = await setup();

      expect(() => choice(answerName()).click()).not.toThrow();
      await refresh();

      expect(stat('score')).toBe('1/1');
      expect(stat('best')).toBe('1');
      setItem.mockRestore();
    });
  });

  describe('missed animals', () => {
    it('saves a missed id on a wrong answer and shows the practice control', async () => {
      const { choices, practice, refresh, answerName } = await setup(vi.fn(() => of(photos)));
      expect(practice()).toBeNull();

      choices()
        .find((b) => !b.textContent!.includes(answerName()))!
        .click();
      await refresh();

      expect(JSON.parse(localStorage.getItem(QUIZ_MISSED_STORAGE)!)).toEqual([1]);
      expect(practice()!.textContent!.trim()).toBe('Practice missed (1)');
      expect(practice()!.getAttribute('aria-pressed')).toBe('false');
    });

    it('does not duplicate a missed id on another wrong answer', async () => {
      const { element, choice, choices, refresh, answerName } = await setup(
        vi.fn(() => of(photos)),
      );
      const wrong = () => choices().find((b) => !b.textContent!.includes(answerName()))!;
      wrong().click();
      await refresh();
      const missed = JSON.parse(localStorage.getItem(QUIZ_MISSED_STORAGE)!) as number[];
      element.querySelector<HTMLButtonElement>('button.next')!.click();
      await refresh();
      choice(answerName()).click();
      await refresh();
      element.querySelector<HTMLButtonElement>('button.next')!.click();
      await refresh();
      wrong().click();
      await refresh();

      const ids = JSON.parse(localStorage.getItem(QUIZ_MISSED_STORAGE)!) as number[];
      expect(ids[0]).toBe(missed[0]);
      expect(ids.filter((id) => id === missed[0])).toHaveLength(1);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('removes a missed id after one correct answer', async () => {
      localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify([1, 2]));
      const { choice, practice, refresh, answerName } = await setup(vi.fn(() => of(photos)));

      expect(practice()!.textContent!.trim()).toBe('Practice missed (2)');
      choice(answerName()).click();
      await refresh();

      expect(JSON.parse(localStorage.getItem(QUIZ_MISSED_STORAGE)!)).toEqual([2]);
      expect(practice()!.textContent!.trim()).toBe('Practice missed (1)');
    });

    it('restores missed ids from localStorage', async () => {
      localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify([4, 6]));
      const { practice } = await setup(vi.fn(() => of(photos)));
      expect(practice()!.textContent!.trim()).toBe('Practice missed (2)');
    });

    it('narrows the pool to missed animals in practice mode', async () => {
      localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify([1, 2, 3, 4]));
      const { element, choices, practice, refresh, stat } = await setup(vi.fn(() => of(photos)));
      practice()!.click();
      await refresh();

      expect(practice()!.getAttribute('aria-pressed')).toBe('true');
      expect(element.querySelector('.quiz-photo-slot .quiz-photo-placeholder')).not.toBeNull();
      expect(
        choices()
          .map((b) => b.querySelector('.choice-name')!.textContent)
          .sort(),
      ).toEqual(['Axolotl', 'Aye-aye', 'Okapi', 'Shoebill']);
      expect(stat('score')).toBe('0/0');
      expect(
        element
          .querySelector<HTMLButtonElement>('button.quiz-options')!
          .getAttribute('aria-expanded'),
      ).toBe('true');
      expect(element.querySelector('[data-round="progress"]')!.textContent).toContain(
        'Question 1 of 4',
      );
    });

    it('finishes the planned practice round before leaving practice after the last miss clears', async () => {
      localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify([1, 2, 3, 4]));
      const { fixture, refresh } = await setup(vi.fn(() => of(photos)));
      const quiz = fixture.componentInstance;
      quiz.setPracticeMode(true);
      await refresh();
      expect(quiz.plan()).toHaveLength(4);
      for (let i = 0; i < 4; i++) {
        quiz.choose(quiz.round()!.answer);
        await refresh();
        expect(quiz.practiceMode()).toBe(true);
        quiz.next();
        await refresh();
      }
      expect(quiz.finished()).toBe(true);
      expect(quiz.practiceMode()).toBe(false);
      expect(quiz.missedIds()).toEqual([]);
      quiz.restart();
      await refresh();
      expect(quiz.plan()).toHaveLength(10);
    });

    it('starts a new score and streak when entering practice mode', async () => {
      localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify([1, 2, 3, 4]));
      const { choice, practice, refresh, stat, answerName } = await setup(vi.fn(() => of(photos)));
      choice(answerName()).click();
      await refresh();
      expect(stat('streak')).toBe('1');

      practice()!.click();
      await refresh();

      expect(stat('streak')).toBe('0');
      expect(stat('score')).toBe('0/0');
    });

    it('shows an empty state when practice has too few animals', async () => {
      localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify([1, 2]));
      const { element, choices, practice, refresh } = await setup(vi.fn(() => of(photos)));
      practice()!.click();
      await refresh();

      expect(choices()).toHaveLength(0);
      expect(element.querySelector('.quiz-photo')).toBeNull();
      expect(element.querySelector('.state-message')!.textContent).toContain(
        'Not enough missed animals to practice',
      );

      element.querySelector<HTMLButtonElement>('button.exit-practice')!.click();
      await refresh();

      expect(choices()).toHaveLength(4);
      expect(practice()!.getAttribute('aria-pressed')).toBe('false');
    });

    it('clears the last missed id and hides the practice control', async () => {
      localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify([1]));
      const { choice, practice, refresh, answerName } = await setup(vi.fn(() => of(photos)));
      expect(practice()!.textContent!.trim()).toBe('Practice missed (1)');
      choice(answerName()).click();
      await refresh();

      expect(localStorage.getItem(QUIZ_MISSED_STORAGE)).toBeNull();
      expect(practice()).toBeNull();
    });

    it('combines practice mode with class filters', async () => {
      localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify([1, 3, 5, 6, 7]));
      const { element, choices, practice, refresh } = await setup(vi.fn(() => of(wild)));
      practice()!.click();
      await refresh();

      const classSelect = element.querySelector<HTMLSelectElement>('select.filter-class')!;
      classSelect.value = 'mammal';
      classSelect.dispatchEvent(new Event('change'));
      await refresh();

      const names = choices().map((b) => b.querySelector('.choice-name')!.textContent);
      expect(names).toHaveLength(4);
      for (const name of names) {
        expect(['Aye-aye', 'Lion', 'Okapi', 'Tapir', 'Wolf']).toContain(name);
      }
    });
  });

  describe('daily challenge', () => {
    const many = photos;

    const dailyBtn = (element: HTMLElement) =>
      element.querySelector<HTMLButtonElement>('button.daily-challenge')!;

    it('enters daily mode with a seeded progress label and hides filters', async () => {
      const catalog = photos.map((item, index) =>
        classed(
          item.id,
          item.commonName,
          index % 2 === 0 ? 'mammal' : 'bird',
          index % 2 === 0 ? 'forest' : 'wetland',
          item.thumbnailUrl,
        ),
      );
      const { element, choices, refresh } = await setup(vi.fn(() => of(catalog)));
      expect(dailyBtn(element).textContent!.trim()).toBe('Daily challenge');
      expect(element.querySelector('select.filter-class')).not.toBeNull();

      dailyBtn(element).click();
      await refresh();

      expect(dailyBtn(element).getAttribute('aria-pressed')).toBe('true');
      expect(element.querySelector('[data-daily="progress"]')!.textContent).toContain(
        'Question 1 of 10',
      );
      expect(element.querySelectorAll('.quiz-progress-dot')).toHaveLength(10);
      expect(element.querySelector('.quiz-progress-dot--current')?.getAttribute('aria-label')).toBe(
        'Question 1 of 10',
      );
      expect(element.querySelector('select.filter-class')).toBeNull();
      expect(element.querySelector('button.practice-missed')).toBeNull();
      expect(element.querySelector('button.quiz-options')).toBeNull();
      expect(dailyBtn(element).closest('.quiz-control-group')).not.toBeNull();
      expect(dailyBtn(element).closest('.quiz-options-panel')).toBeNull();
      expect(choices()).toHaveLength(4);
      expect(element.querySelector('.quiz-photo-slot .quiz-photo-placeholder')).not.toBeNull();
    });

    it('plays the same answer order for the same day', async () => {
      const plan = buildDailyPlan(testFacts, many, quizDateKey())!;
      const { choice, element, refresh, photo } = await setup(vi.fn(() => of(many)));
      dailyBtn(element).click();
      await refresh();

      expect(plan[0].kind).toBe('fact');
      expect(element.querySelector('.quiz-photo-slot .quiz-photo-placeholder')).not.toBeNull();

      choice(plan[0].answer.commonName).click();
      await refresh();
      element.querySelector<HTMLButtonElement>('button.next')!.click();
      await refresh();

      expect(plan[1].kind).toBe('photo');
      expect(photo().getAttribute('src')).toBe(plan[1].answer.thumbnailUrl);
      expect(element.querySelector('[data-daily="progress"]')!.textContent).toContain(
        'Question 2 of 10',
      );
    });

    it("saves and restores today's best after finishing", async () => {
      const plan = buildDailyPlan(testFacts, many, quizDateKey())!;
      const { choice, element, refresh, stat } = await setup(vi.fn(() => of(many)));
      dailyBtn(element).click();
      await refresh();

      for (let i = 0; i < plan.length; i++) {
        choice(plan[i].answer.commonName).click();
        await refresh();
        element.querySelector<HTMLButtonElement>('button.next')!.click();
        await refresh();
      }

      expect(element.querySelector('[data-daily="done"]')!.textContent).toContain('10/10');
      expect(stat('score')).toBe('10/10');
      const saved = JSON.parse(localStorage.getItem(QUIZ_DAILY_STORAGE)!);
      expect(saved).toEqual({ date: quizDateKey(), score: 10, streak: 10, total: 10 });
      expect(element.querySelector('[data-daily="best"]')!.textContent).toContain(
        "Today's best: 10/10",
      );
      expect(element.querySelector('.round-summary')!.textContent).toContain('10 of 10');
      expect(element.querySelector('#round-summary-title')!.textContent).toBe(
        'Perfect! You know your animals',
      );
      expect(element.querySelector('[data-daily="done"]')!.classList).toContain('visually-hidden');
      expect(element.querySelector('.round-summary')!.textContent).not.toContain(
        'Daily challenge complete',
      );
      expect(element.querySelector('[data-daily="progress"]')).toBeNull();
      expect(element.querySelector('.quiz-progress-dots')).toBeNull();
      expect(element.querySelector('[data-share="score"]')!.textContent).toContain('10/10');

      element.querySelector<HTMLButtonElement>('button.daily-exit')!.click();
      await refresh();
      expect(dailyBtn(element).getAttribute('aria-pressed')).toBe('false');
      expect(element.querySelector('button.choice')).not.toBeNull();
    });

    it("keeps today's better daily score when a later run is worse", async () => {
      localStorage.setItem(
        QUIZ_DAILY_STORAGE,
        JSON.stringify({ date: quizDateKey(), score: 8, streak: 4, total: QUIZ_DAILY_ROUNDS }),
      );
      const { fixture, element, refresh } = await setup(vi.fn(() => of(many)));
      const quiz = fixture.componentInstance;
      dailyBtn(element).click();
      await refresh();

      for (let i = 0; i < QUIZ_DAILY_ROUNDS; i++) {
        if (i < 4) quiz.showSolution();
        else quiz.choose(quiz.round()!.answer);
        await refresh();
        quiz.next();
        await refresh();
      }

      expect(JSON.parse(localStorage.getItem(QUIZ_DAILY_STORAGE)!)).toEqual({
        date: quizDateKey(),
        score: 8,
        streak: 4,
        total: QUIZ_DAILY_ROUNDS,
      });
      expect(element.querySelector('[data-daily="best"]')!.textContent).toContain(
        "Today's best: 8/10",
      );
      expect(element.querySelector('[data-share="score"]')!.textContent).toContain('6/10');
    });

    it('replaces a same-score daily best when the later run has a longer streak', async () => {
      localStorage.setItem(
        QUIZ_DAILY_STORAGE,
        JSON.stringify({ date: quizDateKey(), score: 8, streak: 3, total: QUIZ_DAILY_ROUNDS }),
      );
      const { fixture, element, refresh } = await setup(vi.fn(() => of(many)));
      const quiz = fixture.componentInstance;
      dailyBtn(element).click();
      await refresh();

      for (let i = 0; i < QUIZ_DAILY_ROUNDS; i++) {
        if (i < 2) quiz.showSolution();
        else quiz.choose(quiz.round()!.answer);
        await refresh();
        quiz.next();
        await refresh();
      }

      expect(JSON.parse(localStorage.getItem(QUIZ_DAILY_STORAGE)!)).toEqual({
        date: quizDateKey(),
        score: 8,
        streak: 8,
        total: QUIZ_DAILY_ROUNDS,
      });
      expect(element.querySelector('[data-daily="best"]')!.textContent).toContain(
        "Today's best: 8/10",
      );
    });

    it('keeps a same-score daily best when the later run has a shorter streak', async () => {
      localStorage.setItem(
        QUIZ_DAILY_STORAGE,
        JSON.stringify({ date: quizDateKey(), score: 8, streak: 8, total: QUIZ_DAILY_ROUNDS }),
      );
      const { fixture, element, refresh } = await setup(vi.fn(() => of(many)));
      const quiz = fixture.componentInstance;
      dailyBtn(element).click();
      await refresh();

      for (let i = 0; i < QUIZ_DAILY_ROUNDS; i++) {
        if (i === 4 || i === 9) quiz.showSolution();
        else quiz.choose(quiz.round()!.answer);
        await refresh();
        quiz.next();
        await refresh();
      }

      expect(JSON.parse(localStorage.getItem(QUIZ_DAILY_STORAGE)!)).toEqual({
        date: quizDateKey(),
        score: 8,
        streak: 8,
        total: QUIZ_DAILY_ROUNDS,
      });
      expect(element.querySelector('[data-daily="best"]')!.textContent).toContain(
        "Today's best: 8/10",
      );
      expect(element.querySelector('[data-share="score"]')!.textContent).toContain('8/10');
    });

    it('shows daily missed animals and retries the same ten-question plan', async () => {
      const { fixture, element, refresh } = await setup(vi.fn(() => of(many)));
      const quiz = fixture.componentInstance;
      dailyBtn(element).click();
      await refresh();
      const ids = quiz.plan()!.map((item) => item.answer.id);
      const first = quiz.round()!.answer;
      quiz.showSolution();
      await refresh();
      quiz.next();
      await refresh();
      for (let i = 1; i < QUIZ_DAILY_ROUNDS; i++) {
        quiz.choose(quiz.round()!.answer);
        await refresh();
        quiz.next();
        await refresh();
      }
      const link = element.querySelector<HTMLAnchorElement>('.round-missed-list a')!;
      expect(link.textContent!.trim()).toBe(first.commonName);
      expect(link.getAttribute('href')).toBe(`/animals/${first.id}`);
      expect(element.querySelector('[data-share="score"]')!.textContent).toContain('9/10');
      element.querySelector<HTMLButtonElement>('.daily-again')!.click();
      await refresh();
      expect(quiz.plan()!.map((item) => item.answer.id)).toEqual(ids);
      expect(quiz.score()).toBe(0);
      expect(element.querySelector('[data-daily="progress"]')!.textContent).toContain(
        'Question 1 of 10',
      );
    });

    it('shows an empty state when daily cannot be built', async () => {
      const { element, refresh } = await setup(vi.fn(() => of(many.slice(0, 3))));
      dailyBtn(element).click();
      await refresh();

      expect(element.querySelector('.state-message')!.textContent).toContain(
        'Not enough matching facts',
      );
      element.querySelector<HTMLButtonElement>('button.daily-exit')!.click();
      await refresh();
      expect(dailyBtn(element).getAttribute('aria-pressed')).toBe('false');
    });
  });
  describe('filters', () => {
    const select = (element: HTMLElement, name: 'class' | 'habitat') =>
      element.querySelector<HTMLSelectElement>(`select.filter-${name}`)!;
    const options = (el: HTMLSelectElement) =>
      Array.from(el.options).map((o) => o.textContent!.trim());
    const change = async (el: HTMLSelectElement, value: string, refresh: () => Promise<void>) => {
      el.value = value;
      el.dispatchEvent(new Event('change'));
      await refresh();
    };

    it('lists English filters in a closed popover that opens without starting a round', async () => {
      localStorage.setItem(QUIZ_MISSED_STORAGE, JSON.stringify([1, 2, 3, 4]));
      const { element, fixture } = await setup(vi.fn(() => of(wild)));
      const button = element.querySelector<HTMLButtonElement>('button.quiz-options')!;
      const panel = element.querySelector<HTMLElement>('.quiz-options-panel')!;
      const plan = fixture.componentInstance.plan();

      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.textContent!.trim()).toBe('Options');
      expect(panel.hidden).toBe(true);
      expect(options(select(element, 'class'))).toEqual(['All', 'Amphibian', 'Bird', 'Mammal']);
      expect(options(select(element, 'habitat'))).toEqual([
        'All',
        'Forest',
        'Freshwater',
        'Grassland',
        'Wetland',
      ]);
      expect(select(element, 'class').value).toBe('');
      expect(panel.contains(select(element, 'class'))).toBe(true);
      expect(panel.contains(select(element, 'habitat'))).toBe(true);
      expect(panel.contains(element.querySelector('button.practice-missed'))).toBe(true);
      expect(panel.parentElement?.classList).toContain('quiz-options-root');
      expect(getComputedStyle(panel.parentElement!).position).toBe('relative');
      expect(getComputedStyle(panel).position).toBe('absolute');
      expect(getComputedStyle(panel).right).toBe('0px');
      expect(getComputedStyle(panel).zIndex).toBe('10');
      expect(getComputedStyle(panel).boxShadow).not.toBe('none');
      expect(parseFloat(getComputedStyle(panel).maxWidth)).toBeLessThanOrEqual(
        window.innerWidth - 32,
      );
      expect(
        panel.compareDocumentPosition(element.querySelector('.quiz-scorebar')!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(button.classList).toContain('pill-sm');
      expect(element.querySelector('button.daily-challenge')!.classList).toContain('pill-sm');

      button.click();
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('true');
      expect(button.classList).toContain('is-active');
      expect(panel.hidden).toBe(false);
      select(element, 'class').dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(button.getAttribute('aria-expanded')).toBe('true');
      expect(fixture.componentInstance.plan()).toBe(plan);

      button.click();
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.classList).not.toContain('is-active');
    });

    it('uses the same compact control group for Daily and Options', async () => {
      const { element } = await setup(vi.fn(() => of(wild)));
      const controls = element.querySelector('.quiz-control-group')!;

      expect(controls.querySelector('button.daily-challenge')).not.toBeNull();
      expect(controls.querySelector('button.quiz-options')).not.toBeNull();
      expect(getComputedStyle(controls).display).toBe('flex');
      expect(getComputedStyle(controls).gap).toBe('0.5rem');
    });

    it('returns focus after Escape but not after an outside click', async () => {
      const { element, fixture } = await setup(vi.fn(() => of(wild)));
      const button = element.querySelector<HTMLButtonElement>('button.quiz-options')!;

      button.click();
      fixture.detectChanges();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(button);

      button.click();
      fixture.detectChanges();
      const outside = element.querySelector<HTMLElement>('.quiz-scorebar')!;
      outside.tabIndex = 0;
      outside.focus();
      outside.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(outside);
    });

    it('shows a selected filter on the closed Options button', async () => {
      const { element, fixture, refresh } = await setup(vi.fn(() => of(wild)));
      const button = element.querySelector<HTMLButtonElement>('button.quiz-options')!;
      button.click();
      fixture.detectChanges();
      await change(select(element, 'class'), 'mammal', refresh);
      expect(button.getAttribute('aria-expanded')).toBe('true');
      expect(button.textContent).toContain('Mammal');
      const badge = button.querySelector('.quiz-filter-badge');
      expect(badge?.classList).toContain('badge');
      expect(badge?.textContent).toContain('Mammal');

      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.textContent).toContain('Mammal');
    });

    it('flattens, normalizes, deduplicates and sorts habitat options', async () => {
      const animals = [
        { ...wild[0], habitatTypes: [' Forest ', 'OCEAN', ''] },
        { ...wild[1], habitatTypes: ['freshwater', ' forest '] },
        { ...wild[3], habitatTypes: ['WETLAND', ' ocean ', ' '] },
        { ...wild[4], habitatTypes: [] },
      ];
      const { element } = await setup(vi.fn(() => of(animals)));
      const habitat = select(element, 'habitat');

      expect(Array.from(habitat.options).map((option) => option.value)).toEqual([
        '',
        'forest',
        'freshwater',
        'ocean',
        'wetland',
      ]);
      expect(options(habitat)).toEqual(['All', 'Forest', 'Freshwater', 'Ocean', 'Wetland']);
    });

    it('filters by a non-first habitat and retains it across normalized filters', async () => {
      const animals = [wild[0], wild[2], wild[4], wild[6]].map((item) => ({
        ...item,
        habitatTypes: [' Forest ', 'OCEAN'],
      }));
      animals.push(wild[1]);
      const { fixture, element, choices, refresh } = await setup(vi.fn(() => of(animals)));

      await change(select(element, 'habitat'), 'ocean', refresh);
      expect(
        choices()
          .map((button) => button.querySelector('.choice-name')!.textContent)
          .sort(),
      ).toEqual(['Aye-aye', 'Okapi', 'Tapir', 'Wolf']);
      expect(
        fixture.componentInstance
          .plan()!
          .every((round) =>
            round.choices.every((choice) =>
              matchesFilter(choice, { taxonomicClass: '', habitatType: 'ocean' }),
            ),
          ),
      ).toBe(true);

      await change(select(element, 'class'), 'mammal', refresh);
      expect(select(element, 'habitat').value).toBe('ocean');
      expect(fixture.componentInstance.habitatFilter()).toBe('ocean');
      expect(options(select(element, 'habitat'))).toEqual(['All', 'Forest', 'Freshwater', 'Ocean']);
    });

    it('only asks about animals of the chosen class and habitat', async () => {
      const { element, choices, refresh } = await setup(vi.fn(() => of(wild)));
      const names = () => choices().map((b) => b.querySelector('.choice-name')!.textContent);

      await change(select(element, 'class'), 'mammal', refresh);
      expect(
        element
          .querySelector<HTMLButtonElement>('button.quiz-options')!
          .getAttribute('aria-expanded'),
      ).toBe('true');
      expect(choices()).toHaveLength(4);
      for (const name of names()) {
        expect(['Okapi', 'Aye-aye', 'Tapir', 'Lion', 'Wolf']).toContain(name);
      }

      await change(select(element, 'habitat'), 'forest', refresh);
      expect([...names()].sort()).toEqual(['Aye-aye', 'Okapi', 'Tapir', 'Wolf']);
      expect(select(element, 'class').value).toBe('mammal');
      expect(select(element, 'habitat').value).toBe('forest');
    });

    it('explains when a filter has too few animals and can reset it', async () => {
      const { element, choices, refresh } = await setup(vi.fn(() => of(wild)));

      await change(select(element, 'class'), 'bird', refresh);

      expect(choices()).toHaveLength(0);
      expect(element.querySelector('.quiz-photo')).toBeNull();
      expect(element.querySelector('.state-message')!.textContent).toContain(
        'Not enough animals for this filter',
      );

      element.querySelector<HTMLButtonElement>('button.reset-filters')!.click();
      await refresh();

      expect(choices()).toHaveLength(4);
      expect(select(element, 'class').value).toBe('');
      expect(element.querySelector('button.reset-filters')).toBeNull();
      expect(document.activeElement).toBe(choices()[0]);
    });

    it('focuses the Options summary after clearing filters when no choices are available', async () => {
      const { fixture, element, refresh } = await setup(vi.fn(() => of(wild.slice(0, 3))));

      fixture.componentInstance.clearFilters();
      await refresh();

      expect(element.querySelector('button.choice')).toBeNull();
      expect(document.activeElement).toBe(element.querySelector('button.quiz-options'));
    });

    it('asks each matching fact once, then starts a new round', async () => {
      const noPhotos = zoo.map((item) => ({ ...item, thumbnailUrl: null }));
      const { element, choice, refresh } = await setup(vi.fn(() => of(noPhotos)));
      const prompt = () => element.querySelector('.quiz-prompt')!.textContent!;
      const seen: string[] = [];
      for (let i = 0; i < zoo.length; i++) {
        const text = prompt();
        seen.push(text);
        const name = text.slice('Which fact matches '.length, -1);
        choice(name).click();
        await refresh();
        element.querySelector<HTMLButtonElement>('button.next')!.click();
        await refresh();
      }
      expect(new Set(seen).size).toBe(zoo.length);
      expect(element.querySelector('.round-summary')).not.toBeNull();
      element.querySelector<HTMLButtonElement>('.round-again')!.click();
      await refresh();
      expect(prompt()).not.toBe(seen[seen.length - 1]);
      expect(seen).toContain(prompt());
    });

    it('rebuilds the cycle for a filtered pool', async () => {
      const { element, refresh } = await setup(vi.fn(() => of(wild)));
      const select = element.querySelector<HTMLSelectElement>('select.filter-class')!;
      select.value = 'mammal';
      select.dispatchEvent(new Event('change'));
      await refresh();

      const text = element.querySelector('.quiz-prompt')!.textContent!;
      expect(text).not.toContain('Axolotl');
      expect(text).not.toContain('Shoebill');
      expect(
        ['Okapi', 'Aye-aye', 'Tapir', 'Lion', 'Wolf'].some((name) => text.includes(name)),
      ).toBe(true);
    });

    it('starts a new score and streak when the filter changes', async () => {
      const { element, choice, stat, refresh, answerName } = await setup(vi.fn(() => of(wild)));
      choice(answerName()).click();
      await refresh();

      await change(select(element, 'class'), 'mammal', refresh);

      expect(stat('streak')).toBe('0');
      expect(stat('score')).toBe('0/0');
      expect(element.querySelector('.result')).toBeNull();
    });
  });
});
