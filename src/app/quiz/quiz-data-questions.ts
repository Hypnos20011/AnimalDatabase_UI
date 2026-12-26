import { Animal } from '../animal-model/animal.model';
import { displayLabel } from '../shared/display-labels';
import { HABITAT_TYPES } from '../shared/habitat-types';
import { IUCN_STATUSES_ORDER, iucnRank } from '../shared/iucn';
import { formatMeasurementRange, MeasurementKind } from '../shared/unit-conversion';
import type { QuizRound } from './quiz';

export const QUIZ_CHOICES = 4;

export const QUIZ_DATA_MARGIN = 1.5;

const DATA_QUESTION_TYPES = [
  'length-max',
  'length-min',
  'weight-max',
  'weight-min',
  'lifespan-max',
  'iucn',
  'habitat',
  'class',
] as const;

export type DataQuestionType = (typeof DATA_QUESTION_TYPES)[number];

export interface DataQuestion {
  type: DataQuestionType;
  target: string | null;
}

type HabitatType = (typeof HABITAT_TYPES)[number];
const ANIMAL_CLASSES = ['mammal', 'bird', 'reptile', 'amphibian', 'fish', 'invertebrate'] as const;
type AnimalClass = (typeof ANIMAL_CLASSES)[number];
type IucnTarget =
  'least concern' | 'near threatened' | 'vulnerable' | 'endangered' | 'critically endangered';
type NumericQuestionType =
  'length-max' | 'length-min' | 'weight-max' | 'weight-min' | 'lifespan-max';
type NumericValueKey =
  | 'lengthMmMin'
  | 'lengthMmMax'
  | 'weightGramsMin'
  | 'weightGramsMax'
  | 'lifespanMonthsMin'
  | 'lifespanMonthsMax';

interface NumericQuestionSpec {
  minKey: NumericValueKey;
  maxKey: NumericValueKey;
  kind: MeasurementKind;
  direction: 'max' | 'min';
  text: string;
}

interface FeasibleQuestion {
  question: DataQuestion;
  winners: Animal[];
}

export interface DataRoundOptions {
  usedAnswerIds?: ReadonlySet<number>;
  usedQuestions?: ReadonlySet<string>;
}

export const HABITAT_PHRASES: Record<HabitatType, string> = {
  forest: 'in forests',
  'tropical rainforest': 'in tropical rainforests',
  grassland: 'in grasslands',
  savanna: 'in the savanna',
  desert: 'in deserts',
  mountains: 'in the mountains',
  wetland: 'in wetlands',
  freshwater: 'in fresh water',
  ocean: 'in the ocean',
  'deep sea': 'in the deep sea',
  underground: 'underground',
  'coral reef': 'around coral reefs',
  coast: 'along coasts',
  mangroves: 'in mangroves',
  caves: 'in caves',
  islands: 'on islands',
  scrubland: 'in scrublands',
  tundra: 'in the tundra',
  urban: 'in urban areas',
};

export const CLASS_ARTICLES: Record<AnimalClass, 'a' | 'an'> = {
  mammal: 'a',
  bird: 'a',
  reptile: 'a',
  amphibian: 'an',
  fish: 'a',
  invertebrate: 'an',
};

const USABLE_IUCN_STATUSES = IUCN_STATUSES_ORDER.slice(0, 5) as IucnTarget[];

const HABITAT_GROUPS: Record<HabitatType, readonly HabitatType[]> = {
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

const NUMERIC_QUESTION_SPECS: Record<NumericQuestionType, NumericQuestionSpec> = {
  'length-max': {
    minKey: 'lengthMmMin',
    maxKey: 'lengthMmMax',
    kind: 'length',
    direction: 'max',
    text: 'Which of these animals has the greatest body length?',
  },
  'length-min': {
    minKey: 'lengthMmMin',
    maxKey: 'lengthMmMax',
    kind: 'length',
    direction: 'min',
    text: 'Which of these animals has the smallest body length?',
  },
  'weight-max': {
    minKey: 'weightGramsMin',
    maxKey: 'weightGramsMax',
    kind: 'weight',
    direction: 'max',
    text: 'Which of these animals is the heaviest?',
  },
  'weight-min': {
    minKey: 'weightGramsMin',
    maxKey: 'weightGramsMax',
    kind: 'weight',
    direction: 'min',
    text: 'Which of these animals is the lightest?',
  },
  'lifespan-max': {
    minKey: 'lifespanMonthsMin',
    maxKey: 'lifespanMonthsMax',
    kind: 'lifespan',
    direction: 'max',
    text: 'Which of these animals lives the longest?',
  },
};

const FAMILY_ORDER = ['size', 'lifespan', 'iucn', 'habitat', 'class'] as const;
type DataQuestionFamily = (typeof FAMILY_ORDER)[number];

function categoryKey(value: string | null | undefined): string | null {
  return value?.trim().toLowerCase() || null;
}

function nameKey(animal: Animal): string {
  return animal.commonName.trim().toLowerCase();
}

function sortedNamed(pool: readonly Animal[]): Animal[] {
  return pool
    .filter((animal) => animal.commonName?.trim())
    .slice()
    .sort((a, b) => a.id - b.id);
}

function randomIndex(length: number, random: () => number): number {
  return Math.min(length - 1, Math.max(0, Math.floor(random() * length)));
}

function choose<T>(items: readonly T[], random: () => number): T {
  return items[randomIndex(items.length, random)];
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = randomIndex(index + 1, random);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function numericQuestionType(type: DataQuestionType): type is NumericQuestionType {
  return type in NUMERIC_QUESTION_SPECS;
}

function questionTargets(type: DataQuestionType): readonly (string | null)[] {
  if (numericQuestionType(type)) return [null];
  if (type === 'iucn') return USABLE_IUCN_STATUSES;
  if (type === 'habitat') return HABITAT_TYPES;
  return ANIMAL_CLASSES;
}

function validQuestionTarget(type: DataQuestionType, target: string | null): string | null {
  if (numericQuestionType(type)) return null;
  const key = categoryKey(target);
  if (!key) return null;
  return questionTargets(type).some((candidate) => candidate === key) ? key : null;
}

function questionValid(type: DataQuestionType, target: string | null): boolean {
  if (numericQuestionType(type)) return target === null;
  return validQuestionTarget(type, target) !== null;
}

function questionKey(question: DataQuestion): string {
  return `${question.type}\u0000${question.target ?? ''}`;
}

export function dataQuestionKey(question: DataQuestion): string {
  return questionKey(question);
}

function questionFamily(type: DataQuestionType): DataQuestionFamily {
  if (
    type === 'length-max' ||
    type === 'length-min' ||
    type === 'weight-max' ||
    type === 'weight-min'
  )
    return 'size';
  if (type === 'lifespan-max') return 'lifespan';
  return type;
}

function questionList(): DataQuestion[] {
  return DATA_QUESTION_TYPES.flatMap((type) =>
    questionTargets(type).map((target) => ({ type, target })),
  );
}

function numericRange(
  animal: Animal,
  type: NumericQuestionType,
): { lo: number; hi: number } | null {
  const spec = NUMERIC_QUESTION_SPECS[type];
  const min = animal[spec.minKey];
  const max = animal[spec.maxKey];
  const valid = (value: number | null | undefined): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0;

  if (min == null) {
    if (!valid(max)) return null;
    return { lo: max, hi: max };
  }
  if (!valid(min) || !valid(max) || min > max) return null;
  return { lo: min, hi: max };
}

function clearlyBeats(winner: Animal, other: Animal, type: NumericQuestionType): boolean {
  const winnerRange = numericRange(winner, type);
  const otherRange = numericRange(other, type);
  if (!winnerRange || !otherRange) return false;
  return NUMERIC_QUESTION_SPECS[type].direction === 'max'
    ? winnerRange.lo >= QUIZ_DATA_MARGIN * otherRange.hi && winnerRange.lo > otherRange.hi
    : winnerRange.hi * QUIZ_DATA_MARGIN <= otherRange.lo && winnerRange.hi < otherRange.lo;
}

function statusKey(animal: Animal): string | null {
  const key = categoryKey(animal.iucnStatus);
  return key && USABLE_IUCN_STATUSES.includes(key as IucnTarget) ? key : null;
}

function habitatTags(animal: Animal): string[] {
  return (animal.habitatTypes ?? []).map(categoryKey).filter((tag): tag is string => tag !== null);
}

function relatedHabitats(target: HabitatType): readonly HabitatType[] {
  return HABITAT_GROUPS[target];
}

function winnerMatches(animal: Animal, question: DataQuestion): boolean {
  const target = validQuestionTarget(question.type, question.target);
  if (target === null && !numericQuestionType(question.type)) return false;
  if (numericQuestionType(question.type)) return numericRange(animal, question.type) !== null;
  if (question.type === 'iucn') return statusKey(animal) === target;
  if (question.type === 'habitat') return habitatTags(animal).includes(target!);
  return categoryKey(animal.taxonomicClass) === target;
}

function distractorMatches(answer: Animal, distractor: Animal, question: DataQuestion): boolean {
  const target = validQuestionTarget(question.type, question.target);
  if (target === null && !numericQuestionType(question.type)) return false;
  if (numericQuestionType(question.type)) return clearlyBeats(answer, distractor, question.type);
  if (question.type === 'iucn') {
    const status = statusKey(distractor);
    return status !== null && Math.abs(iucnRank(status) - iucnRank(target!)) >= 2;
  }
  if (question.type === 'habitat') {
    const related = new Set(relatedHabitats(target as HabitatType));
    const tags = habitatTags(distractor);
    return tags.length > 0 && !tags.some((tag) => related.has(tag as HabitatType));
  }
  const className = categoryKey(distractor.taxonomicClass);
  const name = nameKey(distractor);
  return (
    !!className &&
    ANIMAL_CLASSES.includes(className as AnimalClass) &&
    className !== target &&
    !name.includes(target!)
  );
}

function winnerNameAllowed(animal: Animal, target: string): boolean {
  const name = nameKey(animal);
  return ANIMAL_CLASSES.every((className) => className === target || !name.includes(className));
}

function distractorsFor(
  answer: Animal,
  named: readonly Animal[],
  question: DataQuestion,
): Animal[] {
  return named.filter(
    (animal) =>
      animal.id !== answer.id &&
      nameKey(animal) !== nameKey(answer) &&
      distractorMatches(answer, animal, question),
  );
}

function hasEnoughDistractors(
  answer: Animal,
  named: readonly Animal[],
  question: DataQuestion,
): boolean {
  let count = 0;
  for (const animal of named) {
    if (
      animal.id !== answer.id &&
      nameKey(animal) !== nameKey(answer) &&
      distractorMatches(answer, animal, question) &&
      ++count === QUIZ_CHOICES - 1
    ) {
      return true;
    }
  }
  return false;
}

function winnerIsEligible(
  animal: Animal,
  named: readonly Animal[],
  question: DataQuestion,
): boolean {
  if (!winnerMatches(animal, question)) return false;
  if (question.type === 'class' && !winnerNameAllowed(animal, question.target!)) return false;
  return hasEnoughDistractors(animal, named, question);
}

export function dataWinners(
  type: DataQuestionType,
  target: string | null,
  pool: readonly Animal[],
): Animal[] {
  if (!questionValid(type, target)) return [];
  const question = { type, target: numericQuestionType(type) ? null : categoryKey(target) };
  const named = sortedNamed(pool);
  return dataWinnersFromNamed(question, named);
}

function dataWinnersFromNamed(question: DataQuestion, named: readonly Animal[]): Animal[] {
  return named.filter((animal) => winnerIsEligible(animal, named, question));
}

export function dataQuestionText(question: DataQuestion): string {
  if (!questionValid(question.type, question.target)) return '';
  if (numericQuestionType(question.type)) return NUMERIC_QUESTION_SPECS[question.type].text;
  const target = validQuestionTarget(question.type, question.target)!;
  if (question.type === 'iucn') {
    return `Which of these animals is listed as ${displayLabel('iucn', target)} on the IUCN Red List?`;
  }
  if (question.type === 'habitat') {
    return `Which of these animals lives ${HABITAT_PHRASES[target as HabitatType]}?`;
  }
  return `Which of these is ${CLASS_ARTICLES[target as AnimalClass]} ${target}?`;
}

function feasibleQuestions(pool: readonly Animal[]): FeasibleQuestion[] {
  const named = sortedNamed(pool);
  return questionList()
    .map((question) => ({
      question,
      winners: dataWinnersFromNamed(question, named),
    }))
    .filter((candidate) => candidate.winners.length > 0);
}

function pickDistractors(
  answer: Animal,
  pool: readonly Animal[],
  question: DataQuestion,
  random: () => number,
): Animal[] {
  const candidates = distractorsFor(answer, sortedNamed(pool), question);
  const answerClass = categoryKey(answer.taxonomicClass);
  const sameClass = answerClass
    ? candidates.filter((animal) => categoryKey(animal.taxonomicClass) === answerClass)
    : [];
  const otherClasses = candidates.filter((animal) => !sameClass.includes(animal));
  const preferred = shuffled(sameClass, random).slice(0, QUIZ_CHOICES - 1);
  if (preferred.length === QUIZ_CHOICES - 1) return preferred;
  return [
    ...preferred,
    ...shuffled(otherClasses, random).slice(0, QUIZ_CHOICES - 1 - preferred.length),
  ];
}

function buildDataRoundFromFeasible(
  pool: readonly Animal[],
  candidates: readonly FeasibleQuestion[],
  random: () => number,
  avoid: ReadonlySet<number>,
  previousType: DataQuestionType | undefined,
  options: DataRoundOptions,
): QuizRound | null {
  const feasible = candidates.flatMap((candidate) => {
    if (options.usedQuestions?.has(questionKey(candidate.question))) return [];
    const winners = candidate.winners.filter((animal) => !options.usedAnswerIds?.has(animal.id));
    return winners.length > 0 ? [{ question: candidate.question, winners }] : [];
  });
  if (feasible.length === 0) return null;

  const previousFamily = previousType ? questionFamily(previousType) : null;
  const availableFamilies = FAMILY_ORDER.filter((family) =>
    feasible.some((candidate) => questionFamily(candidate.question.type) === family),
  );
  const freshFamilies = previousFamily
    ? availableFamilies.filter((family) => family !== previousFamily)
    : availableFamilies;
  const family = choose(freshFamilies.length > 0 ? freshFamilies : availableFamilies, random);
  const familyQuestions = feasible.filter(
    (candidate) => questionFamily(candidate.question.type) === family,
  );
  let directionalQuestions = familyQuestions;
  if (
    previousType &&
    questionFamily(previousType) === family &&
    (family === 'size' || family === 'lifespan')
  ) {
    const previousDirection = NUMERIC_QUESTION_SPECS[previousType as NumericQuestionType].direction;
    const alternateDirection = previousDirection === 'max' ? 'min' : 'max';
    const alternates = familyQuestions.filter(
      (candidate) =>
        numericQuestionType(candidate.question.type) &&
        NUMERIC_QUESTION_SPECS[candidate.question.type].direction === alternateDirection,
    );
    if (alternates.length > 0) directionalQuestions = alternates;
  }
  const selected = choose(directionalQuestions, random);
  const preferredWinners = selected.winners.filter((animal) => !avoid.has(animal.id));
  const answer = choose(preferredWinners.length > 0 ? preferredWinners : selected.winners, random);
  const distractors = pickDistractors(answer, pool, selected.question, random);
  if (distractors.length !== QUIZ_CHOICES - 1) return null;
  const choices = shuffled([answer, ...distractors], random);
  return {
    kind: 'data',
    fact: null,
    data: selected.question,
    answer,
    choices,
  };
}

export function createDataRoundBuilder(pool: readonly Animal[]) {
  const candidates = feasibleQuestions(pool);
  return (
    random: () => number,
    avoid: ReadonlySet<number> = new Set(),
    previousType?: DataQuestionType,
    options: DataRoundOptions = {},
  ) => buildDataRoundFromFeasible(pool, candidates, random, avoid, previousType, options);
}

export function buildDataRound(
  pool: readonly Animal[],
  random: () => number,
  avoid: ReadonlySet<number> = new Set(),
  previousType?: DataQuestionType,
  options: DataRoundOptions = {},
): QuizRound | null {
  return buildDataRoundFromFeasible(
    pool,
    feasibleQuestions(pool),
    random,
    avoid,
    previousType,
    options,
  );
}

function numericValue(animal: Animal, type: NumericQuestionType): string {
  const spec = NUMERIC_QUESTION_SPECS[type];
  return formatMeasurementRange(animal[spec.minKey], animal[spec.maxKey], spec.kind, {
    month: { one: 'month', other: 'months' },
    year: { one: 'year', other: 'years' },
  });
}

function revealValue(animal: Animal, question: DataQuestion): string {
  if (numericQuestionType(question.type)) return numericValue(animal, question.type);
  if (question.type === 'iucn') {
    return displayLabel('iucn', animal.iucnStatus ?? 'unknown');
  }
  if (question.type === 'habitat') {
    return (animal.habitatTypes ?? [])
      .slice(0, 3)
      .map((habitat) => displayLabel('habitat', habitat))
      .join(', ');
  }
  return categoryKey(animal.taxonomicClass) ?? '';
}

export interface DataRevealValue {
  name: string;
  value: string;
}

export interface DataReveal {
  answer: DataRevealValue;
  others: DataRevealValue[];
}

export function dataReveal(round: QuizRound): DataReveal | null {
  const question = round.data;
  if (!question) return null;
  const revealValueFor = (animal: Animal): DataRevealValue => ({
    name: animal.commonName,
    value: revealValue(animal, question),
  });
  return {
    answer: revealValueFor(round.answer),
    others: round.choices.filter((animal) => animal.id !== round.answer.id).map(revealValueFor),
  };
}
