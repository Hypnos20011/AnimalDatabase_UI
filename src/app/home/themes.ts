import { Animal } from '../animal-model/animal.model';
import { isPublicAnimal } from '../shared/animal-status';
import { formatMeasurementRange } from '../shared/unit-conversion';
import { iucnRank } from '../shared/iucn';
import { displayLabel } from '../shared/display-labels';
import { formatCount } from '../shared/plural';

export const AT_RISK_STATUSES = new Set([
  'endangered',
  'critically endangered',
  'extinct in the wild',
]);

export const TINY_LENGTH_MM_MAX = 150;
export const LONGEST_LIFESPAN_MONTHS_MIN = 360;

export type ThemeSlug = 'at-risk' | 'tiny' | 'longest';
export type ThemeMetric = 'status' | 'length' | 'lifespan';

export interface ThemeDefinition {
  slug: ThemeSlug;
  url: string;
  selector: (animals: readonly Animal[]) => Animal[];
  metric: ThemeMetric;
  formatMetric: (animal: Animal) => string;
  showRank: boolean;
  title: string;
  intro: string;
}

export interface TinyMeasureDefinition {
  queryValue: 'length' | 'wingspan' | 'legspan';
  label: string;
  intro: string;
  selector: ThemeDefinition['selector'];
  formatMetric: ThemeDefinition['formatMetric'];
}

export function mostAtRisk(animals: readonly Animal[]): Animal[] {
  return animals
    .filter(
      (animal) => isPublicAnimal(animal) && AT_RISK_STATUSES.has(normalize(animal.iucnStatus)),
    )
    .sort(
      (left, right) =>
        iucnRank(normalize(right.iucnStatus)) - iucnRank(normalize(left.iucnStatus)) ||
        compareNames(left, right),
    );
}

export function tiniestAnimals(animals: readonly Animal[]): Animal[] {
  return animals
    .filter((animal) => {
      const length = animal.lengthMmMax ?? animal.lengthMmMin;
      return isPublicAnimal(animal) && Number.isFinite(length) && length! <= TINY_LENGTH_MM_MAX;
    })
    .sort(
      (left, right) =>
        representativeLength(left) - representativeLength(right) || compareNames(left, right),
    );
}

export function tiniestByWingspan(animals: readonly Animal[]): Animal[] {
  return animals
    .filter((animal) => {
      const wingspan = animal.wingspanMmMax ?? animal.wingspanMmMin;
      return isPublicAnimal(animal) && Number.isFinite(wingspan) && wingspan! <= TINY_LENGTH_MM_MAX;
    })
    .sort(
      (left, right) =>
        representativeWingspan(left) - representativeWingspan(right) || compareNames(left, right),
    );
}

export function tiniestByLegSpan(animals: readonly Animal[]): Animal[] {
  return animals
    .filter((animal) => {
      const legSpan = animal.legSpanMmMax ?? animal.legSpanMmMin;
      return isPublicAnimal(animal) && Number.isFinite(legSpan) && legSpan! <= TINY_LENGTH_MM_MAX;
    })
    .sort(
      (left, right) =>
        representativeLegSpan(left) - representativeLegSpan(right) || compareNames(left, right),
    );
}

export const TINY_MEASURES = [
  {
    queryValue: 'length',
    label: 'Body length',
    intro: 'Animals with a body length of 15 cm or less, shortest first.',
    selector: tiniestAnimals,
    formatMetric: formatLength,
  },
  {
    queryValue: 'wingspan',
    label: 'Wingspan',
    intro: 'Animals with a wingspan of 15 cm or less, shortest first.',
    selector: tiniestByWingspan,
    formatMetric: formatWingspan,
  },
  {
    queryValue: 'legspan',
    label: 'Leg span',
    intro: 'Animals with a leg span of 15 cm or less, shortest first.',
    selector: tiniestByLegSpan,
    formatMetric: formatLegSpan,
  },
] as const satisfies readonly TinyMeasureDefinition[];

export type TinyMeasure = (typeof TINY_MEASURES)[number];

export function tinyMeasureForQuery(queryValue: string | undefined): TinyMeasure {
  const selected = TINY_MEASURES.find((measure) => measure.queryValue === queryValue);
  return selected ?? TINY_MEASURES[0];
}

export function longestLivedAnimals(animals: readonly Animal[]): Animal[] {
  return animals
    .filter((animal) => {
      const lifespan = animal.lifespanMonthsMax ?? animal.lifespanMonthsMin;
      return (
        isPublicAnimal(animal) &&
        Number.isFinite(lifespan) &&
        lifespan! >= LONGEST_LIFESPAN_MONTHS_MIN
      );
    })
    .sort(
      (left, right) =>
        representativeLifespan(right) - representativeLifespan(left) || compareNames(left, right),
    );
}

export const THEME_REGISTRY: Record<ThemeSlug, ThemeDefinition> = {
  'at-risk': {
    slug: 'at-risk',
    url: '/collections/at-risk',
    selector: mostAtRisk,
    metric: 'status',
    formatMetric: (animal) => displayLabel('iucn', animal.iucnStatus ?? ''),
    showRank: false,
    title: 'Most at risk',
    intro:
      'Animals listed as endangered, critically endangered, or extinct in the wild on the IUCN Red List.',
  },
  tiny: {
    slug: 'tiny',
    url: '/collections/tiny',
    selector: tiniestAnimals,
    metric: 'length',
    formatMetric: formatLength,
    showRank: true,
    title: 'Tiny ones',
    intro: 'Animals with a body length of 15 cm or less, shortest first.',
  },
  longest: {
    slug: 'longest',
    url: '/collections/longest',
    selector: longestLivedAnimals,
    metric: 'lifespan',
    formatMetric: formatLifespan,
    showRank: true,
    title: 'Living the longest',
    intro: 'Animals with a lifespan of 30 years or more, longest first.',
  },
};

export function themeForSlug(slug: string): ThemeDefinition | undefined {
  return Object.prototype.hasOwnProperty.call(THEME_REGISTRY, slug)
    ? THEME_REGISTRY[slug as ThemeSlug]
    : undefined;
}

function formatLength(animal: Animal): string {
  const length = animal.lengthMmMax ?? animal.lengthMmMin!;
  const range = formatMeasurementRange(length, length, 'length', unitWords());
  return `Up to ${range}`;
}

function formatWingspan(animal: Animal): string {
  const wingspan = animal.wingspanMmMax ?? animal.wingspanMmMin!;
  const range = formatMeasurementRange(wingspan, wingspan, 'wingspan', unitWords());
  return `Wingspan up to ${range}`;
}

function formatLegSpan(animal: Animal): string {
  const legSpan = animal.legSpanMmMax ?? animal.legSpanMmMin!;
  const range = formatMeasurementRange(legSpan, legSpan, 'legSpan', unitWords());
  return `Leg span up to ${range}`;
}

function formatLifespan(animal: Animal): string {
  return `Up to ${formatCount(Math.round(representativeLifespan(animal) / 12), { one: 'year', other: 'years' })}`;
}

function unitWords() {
  return {
    month: { one: 'month', other: 'months' },
    year: { one: 'year', other: 'years' },
  };
}

function representativeLength(animal: Animal): number {
  return (animal.lengthMmMax ?? animal.lengthMmMin)!;
}

function representativeWingspan(animal: Animal): number {
  return (animal.wingspanMmMax ?? animal.wingspanMmMin)!;
}

function representativeLegSpan(animal: Animal): number {
  return (animal.legSpanMmMax ?? animal.legSpanMmMin)!;
}

function representativeLifespan(animal: Animal): number {
  return (animal.lifespanMonthsMax ?? animal.lifespanMonthsMin)!;
}

function compareNames(left: Animal, right: Animal): number {
  return left.commonName.localeCompare(right.commonName, 'en') || left.id - right.id;
}

function normalize(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? '';
}
