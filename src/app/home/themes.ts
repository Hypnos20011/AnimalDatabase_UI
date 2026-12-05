import { Animal } from '../animal-model/animal.model';
import { isPublicAnimal } from '../shared/animal-status';
import { formatMeasurementRange } from '../shared/unit-conversion';
import { iucnRank } from '../shared/iucn';
import { LanguageService } from '../shared/i18n/language.service';
import { TranslationKey } from '../shared/i18n/en';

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
  selector: (animals: readonly Animal[], language: string) => Animal[];
  metric: ThemeMetric;
  formatMetric: (animal: Animal, i18n: LanguageService) => string;
  showRank: boolean;
  titleKey: TranslationKey;
  introKey: TranslationKey;
}

export interface TinyMeasureDefinition {
  queryValue: 'length' | 'wingspan' | 'legspan';
  labelKey: TranslationKey;
  introKey: TranslationKey;
  selector: ThemeDefinition['selector'];
  formatMetric: ThemeDefinition['formatMetric'];
}

export function mostAtRisk(animals: readonly Animal[], language: string): Animal[] {
  return animals
    .filter(
      (animal) => isPublicAnimal(animal) && AT_RISK_STATUSES.has(normalize(animal.iucnStatus)),
    )
    .sort(
      (left, right) =>
        iucnRank(normalize(right.iucnStatus)) - iucnRank(normalize(left.iucnStatus)) ||
        compareNames(left, right, language),
    );
}

export function tiniestAnimals(animals: readonly Animal[], language: string): Animal[] {
  return animals
    .filter((animal) => {
      const length = animal.lengthMmMax ?? animal.lengthMmMin;
      return isPublicAnimal(animal) && Number.isFinite(length) && length! <= TINY_LENGTH_MM_MAX;
    })
    .sort(
      (left, right) =>
        representativeLength(left) - representativeLength(right) ||
        compareNames(left, right, language),
    );
}

export function tiniestByWingspan(animals: readonly Animal[], language: string): Animal[] {
  return animals
    .filter((animal) => {
      const wingspan = animal.wingspanMmMax ?? animal.wingspanMmMin;
      return isPublicAnimal(animal) && Number.isFinite(wingspan) && wingspan! <= TINY_LENGTH_MM_MAX;
    })
    .sort(
      (left, right) =>
        representativeWingspan(left) - representativeWingspan(right) ||
        compareNames(left, right, language),
    );
}

export function tiniestByLegSpan(animals: readonly Animal[], language: string): Animal[] {
  return animals
    .filter((animal) => {
      const legSpan = animal.legSpanMmMax ?? animal.legSpanMmMin;
      return isPublicAnimal(animal) && Number.isFinite(legSpan) && legSpan! <= TINY_LENGTH_MM_MAX;
    })
    .sort(
      (left, right) =>
        representativeLegSpan(left) - representativeLegSpan(right) ||
        compareNames(left, right, language),
    );
}

export const TINY_MEASURES = [
  {
    queryValue: 'length',
    labelKey: 'detail.bodyLength',
    introKey: 'collection.tiny.intro',
    selector: tiniestAnimals,
    formatMetric: formatLength,
  },
  {
    queryValue: 'wingspan',
    labelKey: 'detail.wingspan',
    introKey: 'collection.tiny.intro.wingspan',
    selector: tiniestByWingspan,
    formatMetric: formatWingspan,
  },
  {
    queryValue: 'legspan',
    labelKey: 'detail.legSpan',
    introKey: 'collection.tiny.intro.legSpan',
    selector: tiniestByLegSpan,
    formatMetric: formatLegSpan,
  },
] as const satisfies readonly TinyMeasureDefinition[];

export type TinyMeasure = (typeof TINY_MEASURES)[number];

export function tinyMeasureForQuery(queryValue: string | undefined): TinyMeasure {
  const selected = TINY_MEASURES.find((measure) => measure.queryValue === queryValue);
  return selected ?? TINY_MEASURES[0];
}

export function longestLivedAnimals(animals: readonly Animal[], language: string): Animal[] {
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
        representativeLifespan(right) - representativeLifespan(left) ||
        compareNames(left, right, language),
    );
}

export const THEME_REGISTRY: Record<ThemeSlug, ThemeDefinition> = {
  'at-risk': {
    slug: 'at-risk',
    url: '/collections/at-risk',
    selector: mostAtRisk,
    metric: 'status',
    formatMetric: (animal, i18n) => i18n.tValue('iucn', animal.iucnStatus ?? ''),
    showRank: false,
    titleKey: 'home.atRisk',
    introKey: 'collection.atRisk.intro',
  },
  tiny: {
    slug: 'tiny',
    url: '/collections/tiny',
    selector: tiniestAnimals,
    metric: 'length',
    formatMetric: formatLength,
    showRank: true,
    titleKey: 'home.tiny',
    introKey: 'collection.tiny.intro',
  },
  longest: {
    slug: 'longest',
    url: '/collections/longest',
    selector: longestLivedAnimals,
    metric: 'lifespan',
    formatMetric: formatLifespan,
    showRank: true,
    titleKey: 'home.longest',
    introKey: 'collection.longest.intro',
  },
};

export function themeForSlug(slug: string): ThemeDefinition | undefined {
  return Object.prototype.hasOwnProperty.call(THEME_REGISTRY, slug)
    ? THEME_REGISTRY[slug as ThemeSlug]
    : undefined;
}

function formatLength(animal: Animal, i18n: LanguageService): string {
  const length = animal.lengthMmMax ?? animal.lengthMmMin!;
  const range = formatMeasurementRange(length, length, 'length', i18n.language(), unitWords(i18n));
  return i18n.t('home.tiny.value', { length: range });
}

function formatWingspan(animal: Animal, i18n: LanguageService): string {
  const wingspan = animal.wingspanMmMax ?? animal.wingspanMmMin!;
  const range = formatMeasurementRange(
    wingspan,
    wingspan,
    'wingspan',
    i18n.language(),
    unitWords(i18n),
  );
  return i18n.t('home.tiny.wingspanValue', { span: range });
}

function formatLegSpan(animal: Animal, i18n: LanguageService): string {
  const legSpan = animal.legSpanMmMax ?? animal.legSpanMmMin!;
  const range = formatMeasurementRange(
    legSpan,
    legSpan,
    'legSpan',
    i18n.language(),
    unitWords(i18n),
  );
  return i18n.t('home.tiny.legSpanValue', { span: range });
}

function formatLifespan(animal: Animal, i18n: LanguageService): string {
  return i18n.tPlural('home.longest.value', Math.round(representativeLifespan(animal) / 12));
}

function unitWords(i18n: LanguageService) {
  return {
    month: { one: i18n.t('unit.month'), other: i18n.t('unit.months') },
    year: { one: i18n.t('unit.year'), other: i18n.t('unit.years') },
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

function compareNames(left: Animal, right: Animal, language: string): number {
  return left.commonName.localeCompare(right.commonName, language) || left.id - right.id;
}

function normalize(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? '';
}
