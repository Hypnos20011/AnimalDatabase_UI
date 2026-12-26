import { describe, expect, it, vi } from 'vitest';
import { Animal } from '../animal-model/animal.model';
import { HABITAT_TYPES } from '../shared/habitat-types';
import {
  dataWinners,
  dataQuestionKey,
  dataQuestionText,
  dataReveal,
  buildDataRound,
  createDataRoundBuilder,
  QUIZ_DATA_MARGIN,
  type DataQuestionType,
} from './quiz-data-questions';
import type { QuizRound } from './quiz';

type NumericQuestionType =
  'length-max' | 'length-min' | 'weight-max' | 'weight-min' | 'lifespan-max';
type NumericKey =
  | 'lengthMmMin'
  | 'lengthMmMax'
  | 'weightGramsMin'
  | 'weightGramsMax'
  | 'lifespanMonthsMin'
  | 'lifespanMonthsMax';

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const NUMERIC_KEYS: Record<NumericQuestionType, readonly [NumericKey, NumericKey]> = {
  'length-max': ['lengthMmMin', 'lengthMmMax'],
  'length-min': ['lengthMmMin', 'lengthMmMax'],
  'weight-max': ['weightGramsMin', 'weightGramsMax'],
  'weight-min': ['weightGramsMin', 'weightGramsMax'],
  'lifespan-max': ['lifespanMonthsMin', 'lifespanMonthsMax'],
};

function animal(id: number, commonName: string, values: Partial<Animal> = {}): Animal {
  return {
    id,
    commonName,
    scientificName: null,
    thumbnailUrl: null,
    taxonomicClass: null,
    habitatTypes: [],
    habitat: null,
    iucnStatus: null,
    lengthMmMin: null,
    lengthMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    ...values,
  } as Animal;
}

function numericPool(
  type: NumericQuestionType,
  ranges: readonly (readonly [number | null, number | null])[],
  classes: readonly string[] = [],
): Animal[] {
  const [minKey, maxKey] = NUMERIC_KEYS[type];
  return ranges.map(([min, max], index) =>
    animal(index + 1, `Animal ${index + 1}`, {
      [minKey]: min,
      [maxKey]: max,
      taxonomicClass: classes[index] ?? null,
    } as Partial<Animal>),
  );
}

function roundFor(question: QuizRound['data'] & {}, choices: Animal[]): QuizRound {
  return {
    kind: 'data',
    fact: null,
    data: question,
    answer: choices[0],
    choices,
  };
}

describe('quiz data question helpers', () => {
  it('uses the fixed margin for greatest and smallest interval comparisons', () => {
    const greatest = numericPool('length-max', [
      [15, 18],
      [1, 2],
      [3, 5],
      [6, 10],
    ]);
    expect(QUIZ_DATA_MARGIN).toBe(1.5);
    expect(dataWinners('length-max', null, greatest).map((item) => item.id)).toEqual([1]);

    const justUnder = numericPool('length-max', [
      [14.99, 18],
      [1, 2],
      [3, 5],
      [6, 10],
    ]);
    expect(dataWinners('length-max', null, justUnder)).toEqual([]);

    const smallest = numericPool('length-min', [
      [1, 10],
      [15, 20],
      [25, 30],
      [35, 40],
    ]);
    expect(dataWinners('length-min', null, smallest).map((item) => item.id)).toEqual([1]);
    const justUnderMinimumMargin = numericPool('length-min', [
      [1, 10.01],
      [15, 20],
      [25, 30],
      [35, 40],
    ]);
    expect(dataWinners('length-min', null, justUnderMinimumMargin)).toEqual([]);
  });

  it('excludes unknown-only measurements from quiz data rounds', () => {
    const unknownAnimals = Array.from({ length: 4 }, (_, index) =>
      animal(index + 1, `Unknown weight ${index + 1}`, { unknownFacts: ['weight'] }),
    );

    expect(dataWinners('weight-max', null, unknownAnimals)).toEqual([]);
    expect(buildDataRound(unknownAnimals, mulberry32(27))).toBeNull();
  });

  it('supports max-only point intervals and rejects missing, inverted, nonpositive, and nonfinite ranges', () => {
    const maxOnly = numericPool('weight-max', [
      [null, 1000],
      [null, 100],
      [null, 200],
      [null, 400],
    ]);
    expect(dataWinners('weight-max', null, maxOnly).map((item) => item.id)).toEqual([1]);

    const longestLifespan = numericPool('lifespan-max', [
      [null, 100],
      [null, 40],
      [null, 20],
      [null, 10],
    ]);
    expect(dataWinners('lifespan-max', null, longestLifespan).map((item) => item.id)).toEqual([1]);

    const invalidRanges: readonly (readonly [number | null, number | null])[] = [
      [1, null],
      [null, null],
      [0, 20],
      [-1, 20],
      [Number.NaN, 20],
      [20, 10],
      [20, Number.POSITIVE_INFINITY],
    ];
    for (const invalid of invalidRanges) {
      const pool = numericPool('weight-max', [[100, 120], [1, 2], [3, 4], invalid]);
      expect(dataWinners('weight-max', null, pool)).toEqual([]);
    }
  });

  it('keeps interval-overlap and equal measurements from creating a numeric winner', () => {
    const overlapping = numericPool('weight-max', [
      [100, 200],
      [150, 210],
      [50, 180],
      [40, 190],
    ]);
    const tied = numericPool('lifespan-max', [
      [120, 240],
      [120, 240],
      [12, 24],
      [6, 12],
    ]);
    expect(dataWinners('weight-max', null, overlapping)).toEqual([]);
    expect(dataWinners('lifespan-max', null, tied)).toEqual([]);
  });

  it('filters duplicate and blank choice names and has no random fallback when data is infeasible', () => {
    const duplicateNames = numericPool('length-max', [
      [100, 120],
      [1, 2],
      [3, 4],
      [5, 6],
    ]);
    duplicateNames[2].commonName = ' animal 2 ';
    duplicateNames[3].commonName = '   ';
    expect(dataWinners('length-max', null, duplicateNames)).toEqual([]);

    const random = vi.fn(() => 0.5);
    expect(buildDataRound(duplicateNames, random)).toBeNull();
    expect(random).not.toHaveBeenCalled();
  });

  it('keeps IUCN questions to the five ranked statuses and excludes near-rank and unusable distractors', () => {
    const pool = [
      animal(1, 'Target', { iucnStatus: 'Endangered' }),
      animal(2, 'Least concern one', { iucnStatus: 'Least concern' }),
      animal(3, 'Least concern two', { iucnStatus: 'least concern' }),
      animal(4, 'Least concern three', { iucnStatus: 'LEAST CONCERN' }),
      animal(5, 'Vulnerable neighbor', { iucnStatus: 'Vulnerable' }),
      animal(6, 'Critical neighbor', { iucnStatus: 'Critically endangered' }),
      animal(7, 'Missing status', { iucnStatus: null }),
      animal(8, 'Data deficient', { iucnStatus: 'Data deficient' }),
      animal(9, 'Extinct', { iucnStatus: 'Extinct' }),
    ];
    expect(dataWinners('iucn', 'endangered', pool).map((item) => item.id)).toEqual([1]);
    expect(dataWinners('iucn', 'data deficient', pool)).toEqual([]);
    expect(dataWinners('iucn', 'extinct', pool)).toEqual([]);
    const round = buildDataRound(
      pool.filter((item) => ![5, 6].includes(item.id)),
      () => 0,
    );
    expect(round?.kind).toBe('data');
    expect(round?.choices.some((choice) => [7, 8, 9].includes(choice.id))).toBe(false);
  });

  it('requires an actual habitat tag and excludes related types without consulting habitat prose', () => {
    const pool = [
      animal(1, 'Forest winner', { habitatTypes: [' Forest '] }),
      animal(2, 'Rainforest neighbor', { habitatTypes: ['tropical rainforest'] }),
      animal(3, 'No tag', { habitatTypes: [], habitat: 'Desert range' }),
      animal(4, 'Related text', {
        habitatTypes: ['underground'],
        habitat: 'Lives in rainforest canopy',
      }),
      animal(5, 'Ocean animal', { habitatTypes: ['ocean'] }),
      animal(6, 'Mountain animal', { habitatTypes: ['mountains'] }),
      animal(7, 'Desert animal', { habitatTypes: ['desert'] }),
      animal(8, 'Burrowing animal', { habitatTypes: ['underground'] }),
    ];
    expect(dataWinners('habitat', 'forest', pool).map((item) => item.id)).toEqual([1]);
    const round = buildDataRound(pool.slice(0, 6), () => 0);
    expect(round?.kind).toBe('data');
    if (round?.kind === 'data') {
      expect(round.data?.type).toBe('habitat');
      expect(round.data?.target).toBe('forest');
      expect(round.choices.map((choice) => choice.id)).not.toContain(2);
      expect(round.choices.map((choice) => choice.id)).not.toContain(3);
      expect(round.choices.map((choice) => choice.id)).toContain(4);
    }
    expect(HABITAT_TYPES).toContain('forest');
  });

  it('rejects class distractors containing the target word and excludes class-like winner names', () => {
    const pool = [
      animal(1, 'Fisher', { taxonomicClass: 'mammal' }),
      animal(2, 'Wolf', { taxonomicClass: 'bird' }),
      animal(3, 'Cuttlefish', { taxonomicClass: 'invertebrate' }),
      animal(4, 'Lion', { taxonomicClass: 'reptile' }),
      animal(5, 'Otter', { taxonomicClass: 'fish' }),
      animal(6, 'Mammal', { taxonomicClass: 'mammal' }),
      animal(7, 'Puma', { taxonomicClass: 'mammal' }),
      animal(8, 'Hare', { taxonomicClass: 'mammal' }),
    ];
    expect(dataWinners('class', 'mammal', pool).map((item) => item.id)).toEqual([6, 7, 8]);
    const valid = pool.map((item, index) =>
      animal(item.id, `Species ${index}`, {
        taxonomicClass:
          index === 0 ? 'mammal' : ['bird', 'reptile', 'fish', 'invertebrate'][index - 1],
      }),
    );
    expect(dataWinners('class', 'mammal', valid).map((item) => item.id)).toEqual([1]);
  });

  it('prefers unavoided winners and same-class distractors before other classes', () => {
    const iucnPool = [
      animal(1, 'Endangered one', { iucnStatus: 'endangered' }),
      animal(2, 'Endangered two', { iucnStatus: 'endangered' }),
      animal(3, 'Least concern one', { iucnStatus: 'least concern' }),
      animal(4, 'Least concern two', { iucnStatus: 'least concern' }),
      animal(5, 'Least concern three', { iucnStatus: 'least concern' }),
    ];
    const avoided = buildDataRound(iucnPool, () => 0, new Set([1]));
    expect(avoided?.answer.id).toBe(2);

    const numeric = numericPool(
      'length-max',
      [
        [10000, 12000],
        [10, 20],
        [30, 40],
        [50, 60],
        [70, 80],
        [90, 100],
      ],
      ['mammal', 'mammal', 'mammal', 'bird', 'bird', 'bird'],
    );
    const round = buildDataRound(numeric, () => 0);
    expect(round?.data?.type).toBe('length-max');
    expect(round?.choices.filter((choice) => choice.taxonomicClass === 'mammal')).toHaveLength(3);
  });

  it('alternates size direction when the opposite direction is feasible', () => {
    const lengthPool = numericPool('length-max', [
      [1, 2],
      [10, 12],
      [20, 25],
      [40, 50],
    ]);
    expect(dataWinners('length-min', null, lengthPool)).toHaveLength(1);
    expect(dataWinners('length-max', null, lengthPool)).toHaveLength(1);
    expect(buildDataRound(lengthPool, () => 0, new Set(), 'length-max')?.data?.type).toBe(
      'length-min',
    );
  });

  it('switches question families whenever a different family remains feasible', () => {
    const pool = numericPool('length-max', [
      [1, 2],
      [10, 12],
      [20, 25],
      [40, 50],
    ]).map((item, index) => ({
      ...item,
      habitatTypes: [['forest'], ['ocean'], ['desert'], ['mountains']][index],
    }));

    expect(dataWinners('habitat', 'forest', pool)).toHaveLength(1);
    expect(buildDataRound(pool, () => 0, new Set(), 'length-max')?.data?.type).toBe('habitat');
  });

  it('returns fixed English question wording for every supported family', () => {
    const questions = [
      [
        { type: 'length-max', target: null },
        'Which of these animals has the greatest body length?',
      ],
      [
        { type: 'length-min', target: null },
        'Which of these animals has the smallest body length?',
      ],
      [{ type: 'weight-max', target: null }, 'Which of these animals is the heaviest?'],
      [{ type: 'weight-min', target: null }, 'Which of these animals is the lightest?'],
      [{ type: 'lifespan-max', target: null }, 'Which of these animals lives the longest?'],
      [
        { type: 'iucn', target: 'critically endangered' },
        'Which of these animals is listed as Critically endangered on the IUCN Red List?',
      ],
      [{ type: 'habitat', target: 'forest' }, 'Which of these animals lives in forests?'],
      [{ type: 'class', target: 'amphibian' }, 'Which of these is an amphibian?'],
      [{ type: 'class', target: 'mammal' }, 'Which of these is a mammal?'],
    ] as const;
    for (const [question, text] of questions) {
      expect(dataQuestionText(question)).toBe(text);
    }
    const habitatQuestions = [
      ['coral reef', 'around coral reefs'],
      ['coast', 'along coasts'],
      ['mangroves', 'in mangroves'],
      ['caves', 'in caves'],
      ['islands', 'on islands'],
      ['scrubland', 'in scrublands'],
      ['tundra', 'in the tundra'],
      ['urban', 'in urban areas'],
    ] as const;
    for (const [target, phrase] of habitatQuestions) {
      expect(dataQuestionText({ type: 'habitat', target })).toBe(
        `Which of these animals lives ${phrase}?`,
      );
    }
  });

  it('formats all data reveals with site labels, converted ranges, and no more than three habitat tags', () => {
    const questionCases: readonly [
      QuizRound['data'] & {},
      Animal[],
      {
        answer: { name: string; value: string };
        others: { name: string; value: string }[];
      },
    ][] = [
      [
        { type: 'length-max', target: null },
        [
          animal(1, 'Blue whale', { lengthMmMin: 1500, lengthMmMax: 2000 }),
          animal(2, 'Fin whale', { lengthMmMax: 2500 }),
          animal(3, 'Humpback whale', { lengthMmMin: 1000, lengthMmMax: 1250 }),
          animal(4, 'Minke whale', { lengthMmMin: 500, lengthMmMax: 750 }),
        ],
        {
          answer: { name: 'Blue whale', value: '1.5–2 m' },
          others: [
            { name: 'Fin whale', value: 'up to 2.5 m' },
            { name: 'Humpback whale', value: '1–1.25 m' },
            { name: 'Minke whale', value: '50–75 cm' },
          ],
        },
      ],
      [
        { type: 'weight-max', target: null },
        [
          animal(1, 'Heavy whale', { weightGramsMin: 2000, weightGramsMax: 3000 }),
          animal(2, 'Whale two', { weightGramsMax: 1500 }),
          animal(3, 'Whale three', { weightGramsMin: 500, weightGramsMax: 1000 }),
          animal(4, 'Whale four', { weightGramsMin: 100, weightGramsMax: 300 }),
        ],
        {
          answer: { name: 'Heavy whale', value: '2–3 kg' },
          others: [
            { name: 'Whale two', value: 'up to 1.5 kg' },
            { name: 'Whale three', value: '0.5–1 kg' },
            { name: 'Whale four', value: '100–300 g' },
          ],
        },
      ],
      [
        { type: 'lifespan-max', target: null },
        [
          animal(1, 'Tortoise', { lifespanMonthsMin: 24, lifespanMonthsMax: 36 }),
          animal(2, 'Lizard', { lifespanMonthsMax: 12 }),
          animal(3, 'Gecko', { lifespanMonthsMin: 6, lifespanMonthsMax: 9 }),
          animal(4, 'Skink', { lifespanMonthsMin: 1, lifespanMonthsMax: 3 }),
        ],
        {
          answer: { name: 'Tortoise', value: '2–3 years' },
          others: [
            { name: 'Lizard', value: 'up to 12 months' },
            { name: 'Gecko', value: '6–9 months' },
            { name: 'Skink', value: '1–3 months' },
          ],
        },
      ],
      [
        { type: 'iucn', target: 'critically endangered' },
        [
          animal(1, 'Vaquita', { iucnStatus: 'critically endangered' }),
          animal(2, 'Whale two', { iucnStatus: 'least concern' }),
          animal(3, 'Whale three', { iucnStatus: 'vulnerable' }),
          animal(4, 'Whale four', { iucnStatus: 'near threatened' }),
        ],
        {
          answer: { name: 'Vaquita', value: 'Critically endangered' },
          others: [
            { name: 'Whale two', value: 'Least concern' },
            { name: 'Whale three', value: 'Vulnerable' },
            { name: 'Whale four', value: 'Near threatened' },
          ],
        },
      ],
      [
        { type: 'habitat', target: 'forest' },
        [
          animal(1, 'Orangutan', {
            habitatTypes: ['forest', 'tropical rainforest', 'wetland', 'ocean'],
          }),
          animal(2, 'Whale two', { habitatTypes: ['ocean'] }),
          animal(3, 'Whale three', { habitatTypes: ['desert'] }),
          animal(4, 'Whale four', { habitatTypes: ['mountains'] }),
        ],
        {
          answer: { name: 'Orangutan', value: 'Forest, Tropical rainforest, Wetland' },
          others: [
            { name: 'Whale two', value: 'Ocean' },
            { name: 'Whale three', value: 'Desert' },
            { name: 'Whale four', value: 'Mountains' },
          ],
        },
      ],
      [
        { type: 'class', target: 'amphibian' },
        [
          animal(1, 'Axolotl', { taxonomicClass: 'Amphibian' }),
          animal(2, 'Whale two', { taxonomicClass: 'mammal' }),
          animal(3, 'Whale three', { taxonomicClass: 'bird' }),
          animal(4, 'Whale four', { taxonomicClass: 'reptile' }),
        ],
        {
          answer: { name: 'Axolotl', value: 'amphibian' },
          others: [
            { name: 'Whale two', value: 'mammal' },
            { name: 'Whale three', value: 'bird' },
            { name: 'Whale four', value: 'reptile' },
          ],
        },
      ],
    ];
    for (const [question, choices, expected] of questionCases) {
      expect(dataReveal(roundFor(question, choices))).toEqual(expected);
    }
  });

  it('does not support shortest-lifespan questions', () => {
    const unsupportedQuestion = {
      type: 'lifespan-min',
      target: null,
    } as unknown as Parameters<typeof dataQuestionText>[0];
    expect(dataQuestionText(unsupportedQuestion)).toBe('');
  });

  it('produces only rounds with one independently valid answer across seeded messy pools', () => {
    const pool = syntheticPool(120);
    let generated = 0;
    for (let seed = 0; seed < 400; seed++) {
      const round = buildDataRound(pool, mulberry32(seed));
      if (!round) continue;
      generated++;
      expect(round.choices).toHaveLength(4);
      expect(new Set(round.choices.map((choice) => choice.id)).size).toBe(4);
      expect(
        new Set(round.choices.map((choice) => choice.commonName.trim().toLowerCase())).size,
      ).toBe(4);
      const winners = independentlyCorrectChoices(round);
      expect(winners.map((winner) => winner.id)).toEqual([round.answer.id]);
    }
    expect(generated).toBe(400);
  }, 30_000);

  it('keeps a cached data-round builder aligned with one-shot generation', () => {
    const pool = syntheticPool(40);
    const build = createDataRoundBuilder(pool);

    for (const seed of [1, 7, 42, 99]) {
      expect(build(mulberry32(seed))).toEqual(buildDataRound(pool, mulberry32(seed)));
    }

    const previous = buildDataRound(pool, mulberry32(3));
    expect(previous?.data).not.toBeNull();
    expect(
      build(mulberry32(11), new Set([previous!.answer.id]), previous!.data!.type, {
        usedAnswerIds: new Set([previous!.answer.id]),
        usedQuestions: new Set([dataQuestionKey(previous!.data!)]),
      }),
    ).toEqual(
      buildDataRound(pool, mulberry32(11), new Set([previous!.answer.id]), previous!.data!.type, {
        usedAnswerIds: new Set([previous!.answer.id]),
        usedQuestions: new Set([dataQuestionKey(previous!.data!)]),
      }),
    );
  });

  it('lets a reused builder skip used questions and answers across later rounds', () => {
    const pool = syntheticPool(40);
    const build = createDataRoundBuilder(pool);
    const usedQuestions = new Set<string>();
    const usedAnswers = new Set<number>();
    let previousType: DataQuestionType | undefined;
    const rounds: QuizRound[] = [];

    for (let index = 0; index < 6; index++) {
      const round = build(mulberry32(200 + index), usedAnswers, previousType, {
        usedAnswerIds: usedAnswers,
        usedQuestions,
      });
      expect(round?.kind).toBe('data');
      expect(round?.data).not.toBeNull();
      rounds.push(round!);
      usedAnswers.add(round!.answer.id);
      usedQuestions.add(dataQuestionKey(round!.data!));
      previousType = round!.data!.type;
    }

    expect(new Set(rounds.map((round) => dataQuestionKey(round.data!))).size).toBe(rounds.length);
    expect(new Set(rounds.map((round) => round.answer.id)).size).toBe(rounds.length);
  });

  it('returns null from a cached builder after every remaining data question is used', () => {
    const pool = numericPool('length-max', [
      [15, 18],
      [1, 2],
      [3, 5],
      [6, 10],
    ]);
    const build = createDataRoundBuilder(pool);
    const usedQuestions = new Set<string>();

    for (let index = 0; index < 8; index++) {
      const round = build(() => 0, new Set(), undefined, { usedQuestions });
      if (!round?.data) {
        expect(round).toBeNull();
        return;
      }
      usedQuestions.add(dataQuestionKey(round.data));
    }

    expect(build(() => 0, new Set(), undefined, { usedQuestions })).toBeNull();
  });
});

function syntheticPool(count: number): Animal[] {
  const classes = ['mammal', 'bird', 'reptile', 'amphibian', 'fish', 'invertebrate'];
  const statuses = [
    'least concern',
    'near threatened',
    'vulnerable',
    'endangered',
    'critically endangered',
    'data deficient',
    'not evaluated',
    'extinct in the wild',
    'extinct',
    null,
  ];
  const habitats = [...HABITAT_TYPES];
  const measures = (id: number, stride: number): [number | null, number | null] => {
    const value = 2 ** ((id * stride) % 18);
    switch (id % 8) {
      case 0:
        return [null, value];
      case 1:
        return [value, value * 1.2];
      case 2:
        return [value * 0.8, value * 1.1];
      case 3:
        return [value * 2, value];
      case 4:
        return [0, value];
      case 5:
        return [value, null];
      case 6:
        return [Number.NaN, value];
      default:
        return [null, null];
    }
  };

  return Array.from({ length: count }, (_, index) => {
    const id = index + 1;
    const [lengthMmMin, lengthMmMax] = measures(id, 7);
    const [weightGramsMin, weightGramsMax] = measures(id, 11);
    const [lifespanMonthsMin, lifespanMonthsMax] = measures(id, 13);
    const habitatTypes = id % 17 === 0 ? [] : [habitats[(id * 3) % habitats.length]];
    const habitat =
      id % 9 === 0
        ? 'Rainforest and river habitats'
        : id % 7 === 0
          ? 'Mountain desert range'
          : `Species range ${id}`;
    return animal(id, `Species ${id}`, {
      taxonomicClass: classes[(id * 5) % classes.length],
      iucnStatus: statuses[(id * 7) % statuses.length],
      habitatTypes,
      habitat,
      lengthMmMin,
      lengthMmMax,
      weightGramsMin,
      weightGramsMax,
      lifespanMonthsMin,
      lifespanMonthsMax,
    });
  });
}

function independentlyCorrectChoices(round: QuizRound): Animal[] {
  const question = round.data!;
  const choices = round.choices;
  const classes = ['mammal', 'bird', 'reptile', 'amphibian', 'fish', 'invertebrate'];
  const statuses = [
    'least concern',
    'near threatened',
    'vulnerable',
    'endangered',
    'critically endangered',
  ];
  const habitatGroups: Record<string, string[]> = {
    forest: ['forest', 'tropical rainforest'],
    'tropical rainforest': ['forest', 'tropical rainforest'],
    grassland: ['grassland', 'savanna', 'scrubland'],
    savanna: ['grassland', 'savanna', 'scrubland'],
    scrubland: ['grassland', 'savanna', 'scrubland'],
    desert: ['desert'],
    mountains: ['mountains', 'tundra'],
    tundra: ['mountains', 'tundra'],
    wetland: ['wetland', 'freshwater', 'mangroves'],
    freshwater: ['wetland', 'freshwater', 'mangroves'],
    mangroves: ['wetland', 'freshwater', 'mangroves'],
    ocean: ['ocean', 'deep sea', 'coral reef', 'coast', 'islands'],
    'deep sea': ['ocean', 'deep sea', 'coral reef', 'coast', 'islands'],
    'coral reef': ['ocean', 'deep sea', 'coral reef', 'coast', 'islands'],
    coast: ['ocean', 'deep sea', 'coral reef', 'coast', 'islands'],
    islands: ['ocean', 'deep sea', 'coral reef', 'coast', 'islands'],
    underground: ['underground', 'caves'],
    caves: ['underground', 'caves'],
    urban: ['urban'],
  };
  const name = (animal: Animal) => animal.commonName.trim().toLowerCase();
  const category = (value: string | null | undefined) => value?.trim().toLowerCase() ?? '';

  if (
    ['length-max', 'length-min', 'weight-max', 'weight-min', 'lifespan-max'].includes(question.type)
  ) {
    const [minKey, maxKey] = NUMERIC_KEYS[question.type as NumericQuestionType];
    const interval = (animal: Animal) => {
      const min = animal[minKey];
      const max = animal[maxKey];
      if (min == null && typeof max === 'number' && Number.isFinite(max) && max > 0)
        return [max, max] as const;
      if (
        typeof min !== 'number' ||
        !Number.isFinite(min) ||
        min <= 0 ||
        typeof max !== 'number' ||
        !Number.isFinite(max) ||
        max <= 0 ||
        min > max
      )
        return null;
      return [min, max] as const;
    };
    return choices.filter((candidate) => {
      const candidateRange = interval(candidate);
      if (!candidateRange) return false;
      return choices.every((other) => {
        if (other.id === candidate.id) return true;
        const otherRange = interval(other);
        if (!otherRange) return false;
        return question.type.endsWith('-max')
          ? candidateRange[0] >= 1.5 * otherRange[1] && candidateRange[0] > otherRange[1]
          : candidateRange[1] * 1.5 <= otherRange[0] && candidateRange[1] < otherRange[0];
      });
    });
  }

  if (question.type === 'iucn') {
    const targetRank = statuses.indexOf(category(question.target));
    return choices.filter((candidate) => {
      const candidateStatus = category(candidate.iucnStatus);
      if (candidateStatus !== category(question.target)) return false;
      return choices.every((other) => {
        if (other.id === candidate.id) return true;
        const rank = statuses.indexOf(category(other.iucnStatus));
        return rank >= 0 && Math.abs(rank - targetRank) >= 2;
      });
    });
  }

  if (question.type === 'habitat') {
    const target = category(question.target);
    const related = habitatGroups[target] ?? [target];
    return choices.filter((candidate) => {
      if (!candidate.habitatTypes?.some((tag) => category(tag) === target)) return false;
      return choices.every((other) => {
        if (other.id === candidate.id) return true;
        const tags = (other.habitatTypes ?? []).map(category).filter(Boolean);
        return tags.length > 0 && !tags.some((tag) => related.includes(tag));
      });
    });
  }

  const target = category(question.target);
  return choices.filter((candidate) => {
    const candidateClass = category(candidate.taxonomicClass);
    if (
      candidateClass !== target ||
      classes.some((other) => other !== target && name(candidate).includes(other))
    )
      return false;
    return choices.every((other) => {
      if (other.id === candidate.id) return true;
      const otherClass = category(other.taxonomicClass);
      return classes.includes(otherClass) && otherClass !== target && !name(other).includes(target);
    });
  });
}
