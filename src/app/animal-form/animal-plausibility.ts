import { fromCanonical } from '../shared/unit-conversion';
import type { MeasurementKind, MeasurementUnit } from '../shared/unit-conversion';

export type PlausibilitySeverity = 'warn' | 'hint';

export type PlausibilityField =
  | 'general'
  | 'taxonomicClass'
  | 'length'
  | 'wingspan'
  | 'legSpan'
  | 'height'
  | 'weight'
  | 'lifespan'
  | 'habitat'
  | 'rangeRegion';

export interface PlausibilityInput {
  taxonomicClass: string | null;
  lengthMmMin: number | null;
  lengthMmMax: number | null;
  wingspanMmMin: number | null;
  wingspanMmMax: number | null;
  legSpanMmMin: number | null;
  legSpanMmMax: number | null;
  heightMmMin: number | null;
  heightMmMax: number | null;
  weightGramsMin: number | null;
  weightGramsMax: number | null;
  lifespanMonthsMin: number | null;
  lifespanMonthsMax: number | null;
  lengthUnit: 'mm' | 'cm' | 'm';
  wingspanUnit: 'mm' | 'cm' | 'm';
  legSpanUnit: 'mm' | 'cm' | 'm';
  heightUnit: 'mm' | 'cm' | 'm';
  weightUnit: 'g' | 'kg';
  lifespanUnit: 'month' | 'year';
  habitat: string | null;
  rangeRegion: string | null;
  imported: boolean;
}

export interface PlausibilityWarning {
  key: string;
  code: string;
  field: PlausibilityField;
  severity: PlausibilitySeverity;
  question: string;
  detail: string;
}

interface ClassLimits {
  lifespan: number;
  weight: number;
  length: number;
  height: number;
}

export const PLAUSIBILITY_LIMITS: Record<string, ClassLimits> = {
  mammal: { lifespan: 1200, weight: 200000000, length: 35000, height: 6500 },
  bird: { lifespan: 1000, weight: 200000, length: 3500, height: 3000 },
  reptile: { lifespan: 2400, weight: 1500000, length: 10000, height: 3000 },
  amphibian: { lifespan: 1200, weight: 100000, length: 2200, height: 1000 },
  fish: { lifespan: 1200, weight: 40000000, length: 20000, height: 5000 },
  invertebrate: { lifespan: 1200, weight: 1000000, length: 20000, height: 5000 },
};

export const WINGSPAN_CLASSES = ['bird', 'invertebrate'] as const;
export const WINGSPAN_LIMITS_MM: Record<string, number> = { bird: 4000, invertebrate: 450 };
export const LEGSPAN_CLASSES = ['invertebrate'] as const;
export const LEGSPAN_LIMITS_MM: Record<string, number> = { invertebrate: 4500 };

const FIELD_ORDER: PlausibilityField[] = [
  'general',
  'taxonomicClass',
  'length',
  'wingspan',
  'legSpan',
  'height',
  'weight',
  'lifespan',
  'habitat',
  'rangeRegion',
];

const TEMPORAL_WORDS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
  'spring',
  'summer',
  'autumn',
  'winter',
  'breeding',
  'mating',
  'season',
  'januar',
  'februar',
  'märz',
  'mai',
  'juni',
  'juli',
  'oktober',
  'dezember',
  'frühling',
  'sommer',
  'herbst',
  'brutzeit',
  'paarungszeit',
  'jahreszeit',
  'janvier',
  'février',
  'mars',
  'avril',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
  'printemps',
  'été',
  'automne',
  'hiver',
  'saison',
];

const HABITAT_WORDS = [
  'forest',
  'forests',
  'rainforest',
  'rainforests',
  'jungle',
  'jungles',
  'savanna',
  'savannah',
  'grassland',
  'grasslands',
  'swamp',
  'swamps',
  'marsh',
  'marshes',
  'wetland',
  'wetlands',
  'woodland',
  'woodlands',
  'shrubland',
  'shrublands',
  'desert',
  'steppe',
  'canopy',
  'undergrowth',
  'scrub',
  'reef',
  'reefs',
  'burrow',
  'burrows',
];

const MONTH_NAMES = [
  ...TEMPORAL_WORDS.slice(0, 12),
  'januar',
  'februar',
  'märz',
  'april',
  'mai',
  'juni',
  'juli',
  'august',
  'september',
  'oktober',
  'november',
  'dezember',
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

const temporalPattern = wholeWordPattern(TEMPORAL_WORDS);
const habitatPattern = wholeWordPattern(HABITAT_WORDS);
function wholeWordPattern(words: string[]): RegExp {
  const alternatives = [...new Set(words)].sort((a, b) => b.length - a.length).map(escapeRegExp);
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives.join('|')})(?![\\p{L}\\p{N}])`, 'iu');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function finiteValue(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function trimmedText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function displayNumber(value: number, kind: MeasurementKind, unit: MeasurementUnit): string {
  return String(Number(fromCanonical(value, kind, unit)!.toPrecision(10)));
}

function unitLabel(unit: string, value: number): string {
  if (unit === 'month') return value === 1 ? 'month' : 'months';
  if (unit === 'year') return value === 1 ? 'year' : 'years';
  return unit;
}

function displayMeasurement(value: number, kind: MeasurementKind, unit: MeasurementUnit): string {
  const number = displayNumber(value, kind, unit);
  return `${number} ${unitLabel(unit, Number(number))}`;
}

function years(value: number): string {
  return String(Number((value / 12).toFixed(1)));
}

function warning(
  code: string,
  field: PlausibilityField,
  severity: PlausibilitySeverity,
  question: string,
  detail: string,
  values: unknown[],
  ruleOrder: number,
): PlausibilityWarning & { ruleOrder: number } {
  return {
    key: `${code}|${field}|${values.map((value) => (value === null || value === undefined ? '' : String(value))).join('|')}`,
    code,
    field,
    severity,
    question,
    detail,
    ruleOrder,
  };
}

export function checkAnimalPlausibility(input: PlausibilityInput): PlausibilityWarning[] {
  const animalClass = trimmedText(input.taxonomicClass)?.toLowerCase() ?? null;
  const limits = animalClass ? PLAUSIBILITY_LIMITS[animalClass] : undefined;
  const lengthMin = finiteValue(input.lengthMmMin);
  const lengthMax = finiteValue(input.lengthMmMax);
  const wingspanMin = finiteValue(input.wingspanMmMin);
  const wingspanMax = finiteValue(input.wingspanMmMax);
  const legSpanMin = finiteValue(input.legSpanMmMin);
  const legSpanMax = finiteValue(input.legSpanMmMax);
  const heightMin = finiteValue(input.heightMmMin);
  const heightMax = finiteValue(input.heightMmMax);
  const weightMin = finiteValue(input.weightGramsMin);
  const weightMax = finiteValue(input.weightGramsMax);
  const lifespanMin = finiteValue(input.lifespanMonthsMin);
  const lifespanMax = finiteValue(input.lifespanMonthsMax);
  const habitat = trimmedText(input.habitat);
  const range = trimmedText(input.rangeRegion);
  const warnings: Array<PlausibilityWarning & { ruleOrder: number }> = [];

  if (limits && lifespanMax !== null) {
    if (lifespanMax > limits.lifespan) {
      const detail =
        input.lifespanUnit === 'year'
          ? `That is far above the usual maximum of ${years(limits.lifespan)} years for a ${animalClass} (stored as ${displayNumber(lifespanMax, 'lifespan', 'month')} months).`
          : `That is far above the usual maximum of ${years(limits.lifespan)} years for a ${animalClass}.`;
      warnings.push(
        warning(
          'lifespanTooLong',
          'lifespan',
          'warn',
          `Did you mean to write ${displayMeasurement(lifespanMax, 'lifespan', input.lifespanUnit)} as the lifespan?`,
          detail,
          [animalClass, lifespanMax, limits.lifespan],
          1,
        ),
      );
    }

    if (weightMax !== null && weightMax <= 1000 && lifespanMax > 600) {
      warnings.push(
        warning(
          'lifespanLongForSmallAnimal',
          'lifespan',
          'warn',
          `Did you mean to write ${displayMeasurement(lifespanMax, 'lifespan', input.lifespanUnit)} as the lifespan?`,
          `Lifespans over 50 years are unusual for an animal weighing ${displayMeasurement(weightMax, 'weight', input.weightUnit)} or less.`,
          [animalClass, lifespanMax, weightMax],
          2,
        ),
      );
    }

    if (
      animalClass !== null &&
      ['mammal', 'bird', 'reptile', 'amphibian', 'fish'].includes(animalClass) &&
      weightMax !== null &&
      weightMax >= 10000 &&
      lifespanMax < 60
    ) {
      warnings.push(
        warning(
          'lifespanShortForSize',
          'lifespan',
          'warn',
          `Did you mean to write ${displayMeasurement(lifespanMax, 'lifespan', input.lifespanUnit)} as the lifespan?`,
          `A ${animalClass} weighing ${displayMeasurement(weightMax, 'weight', input.weightUnit)} with a lifespan under 5 years is unusual; years may have been entered as months.`,
          [animalClass, lifespanMax, weightMax],
          3,
        ),
      );
    }
  }

  if (limits && weightMax !== null) {
    if (weightMax > limits.weight || (animalClass !== 'invertebrate' && weightMax < 1)) {
      const detail =
        weightMax > limits.weight
          ? `That is above the usual maximum weight of ${displayMeasurement(limits.weight, 'weight', input.weightUnit)} for a ${animalClass}.`
          : 'That is below 1 g for this class; check that the value is stored in grams.';
      warnings.push(
        warning(
          'weightOutOfRange',
          'weight',
          'warn',
          `Did you mean to write ${displayMeasurement(weightMax, 'weight', input.weightUnit)} as the maximum weight?`,
          detail,
          [animalClass, weightMax, limits.weight],
          4,
        ),
      );
    }
  }

  if (
    limits &&
    animalClass !== null &&
    lengthMax !== null &&
    (lengthMax > limits.length ||
      (['mammal', 'bird', 'reptile'].includes(animalClass) && lengthMax < 25))
  ) {
    const detail =
      lengthMax > limits.length
        ? `That is above the usual maximum length of ${displayMeasurement(limits.length, 'length', input.lengthUnit)} for a ${animalClass}.`
        : 'That is below 25 mm for this class; check the length unit.';
    warnings.push(
      warning(
        'lengthOutOfRange',
        'length',
        'warn',
        `Did you mean to write ${displayMeasurement(lengthMax, 'length', input.lengthUnit)} as the maximum length?`,
        detail,
        [animalClass, lengthMax, limits.length],
        5,
      ),
    );
  }

  if (limits && heightMax !== null && heightMax > limits.height) {
    warnings.push(
      warning(
        'heightTooLarge',
        'height',
        'warn',
        `Did you mean to write ${displayMeasurement(heightMax, 'height', input.heightUnit)} as the maximum height?`,
        `That is above the usual maximum height of ${displayMeasurement(limits.height, 'height', input.heightUnit)} for a ${animalClass}.`,
        [animalClass, heightMax, limits.height],
        5,
      ),
    );
  }

  if (
    wingspanMax !== null &&
    animalClass &&
    WINGSPAN_CLASSES.includes(animalClass as (typeof WINGSPAN_CLASSES)[number])
  ) {
    const wingspanLimit = WINGSPAN_LIMITS_MM[animalClass];
    if (wingspanMax > wingspanLimit || (animalClass === 'bird' && wingspanMax < 50)) {
      const detail =
        wingspanMax > wingspanLimit
          ? `That is above the usual maximum wingspan of ${displayMeasurement(wingspanLimit, 'wingspan', input.wingspanUnit)} for a ${animalClass}.`
          : 'That is below 50 mm for a bird; check the unit.';
      warnings.push(
        warning(
          'wingspanOutOfRange',
          'wingspan',
          'warn',
          `Did you mean to write ${displayMeasurement(wingspanMax, 'wingspan', input.wingspanUnit)} as the maximum wingspan?`,
          detail,
          [animalClass, wingspanMax, wingspanLimit],
          1,
        ),
      );
    }
  }

  if (
    wingspanMax !== null &&
    wingspanMax > 0 &&
    lengthMax !== null &&
    lengthMax > 0 &&
    animalClass
  ) {
    const ratio = wingspanMax / lengthMax;
    const minRatio = animalClass === 'bird' ? 0.5 : 0.3;
    const maxRatio = animalClass === 'bird' ? 5 : 10;
    if (
      WINGSPAN_CLASSES.includes(animalClass as (typeof WINGSPAN_CLASSES)[number]) &&
      (ratio < minRatio || ratio > maxRatio)
    ) {
      warnings.push(
        warning(
          'wingspanLengthMismatch',
          'wingspan',
          'warn',
          `Did you mean to write ${displayMeasurement(wingspanMax, 'wingspan', input.wingspanUnit)} as the maximum wingspan?`,
          'Wingspan and length do not fit together; check mm vs cm.',
          [animalClass, wingspanMax, lengthMax, minRatio, maxRatio],
          2,
        ),
      );
    }
  }

  if (
    animalClass &&
    !WINGSPAN_CLASSES.includes(animalClass as (typeof WINGSPAN_CLASSES)[number]) &&
    (wingspanMin !== null || wingspanMax !== null)
  ) {
    warnings.push(
      warning(
        'wingspanUnusualForClass',
        'wingspan',
        'warn',
        `Did you mean to enter a wingspan for a ${animalClass}?`,
        'Wingspan is normally recorded for birds and for invertebrates such as butterflies and moths.',
        [animalClass, wingspanMin, wingspanMax],
        3,
      ),
    );
  }

  if (
    legSpanMax !== null &&
    animalClass &&
    LEGSPAN_CLASSES.includes(animalClass as (typeof LEGSPAN_CLASSES)[number]) &&
    legSpanMax > LEGSPAN_LIMITS_MM[animalClass]
  ) {
    const limit = LEGSPAN_LIMITS_MM[animalClass];
    warnings.push(
      warning(
        'legSpanOutOfRange',
        'legSpan',
        'warn',
        `Did you mean to write ${displayMeasurement(legSpanMax, 'legSpan', input.legSpanUnit)} as the maximum leg span?`,
        `That is above the usual maximum leg span of ${displayMeasurement(limit, 'legSpan', input.legSpanUnit)} for a ${animalClass}.`,
        [animalClass, legSpanMax, limit],
        1,
      ),
    );
  }

  if (legSpanMax !== null && lengthMax !== null && legSpanMax < lengthMax) {
    warnings.push(
      warning(
        'legSpanLengthMismatch',
        'legSpan',
        'warn',
        `Did you mean to write ${displayMeasurement(legSpanMax, 'legSpan', input.legSpanUnit)} as the maximum leg span?`,
        'The maximum leg span cannot be shorter than the body length; check the units.',
        [animalClass, legSpanMax, lengthMax],
        2,
      ),
    );
  }

  if (
    animalClass &&
    !LEGSPAN_CLASSES.includes(animalClass as (typeof LEGSPAN_CLASSES)[number]) &&
    (legSpanMin !== null || legSpanMax !== null)
  ) {
    warnings.push(
      warning(
        'legSpanUnusualForClass',
        'legSpan',
        'warn',
        `Did you mean to enter a leg span for a ${animalClass}?`,
        'Leg span is normally recorded for spiders, harvestmen and other invertebrates.',
        [animalClass, legSpanMin, legSpanMax],
        3,
      ),
    );
  }

  if (limits && lengthMax !== null && lengthMax > 0 && weightMax !== null && weightMax > 0) {
    const ratio = (weightMax * 1e6) / lengthMax ** 3;
    if (ratio > 600 || ratio < 0.05) {
      warnings.push(
        warning(
          'sizeMismatch',
          'weight',
          'warn',
          `Did you mean to write ${displayMeasurement(weightMax, 'weight', input.weightUnit)} for an animal that is ${displayMeasurement(lengthMax, 'length', input.lengthUnit)} long?`,
          'Weight and length do not fit together; check g vs kg and mm vs cm.',
          [animalClass, weightMax, lengthMax],
          6,
        ),
      );
    }
  }

  addSpreadWarning(warnings, 'length', lengthMin, lengthMax, input.lengthUnit, 15, 7);
  addSpreadWarning(warnings, 'wingspan', wingspanMin, wingspanMax, input.wingspanUnit, 15, 7);
  addSpreadWarning(warnings, 'legSpan', legSpanMin, legSpanMax, input.legSpanUnit, 15, 7);
  addSpreadWarning(warnings, 'height', heightMin, heightMax, input.heightUnit, 15, 7);
  addSpreadWarning(warnings, 'weight', weightMin, weightMax, input.weightUnit, 40, 7);
  addSpreadWarning(warnings, 'lifespan', lifespanMin, lifespanMax, input.lifespanUnit, 15, 7);

  if (
    lifespanMax !== null &&
    lifespanMax >= 60 &&
    input.lifespanUnit === 'month' &&
    !(limits && lifespanMax > limits.lifespan)
  ) {
    warnings.push(
      warning(
        'lifespanInMonthsHint',
        'lifespan',
        'hint',
        `${displayNumber(lifespanMax, 'lifespan', 'month')} months is ${years(lifespanMax)} years.`,
        '',
        [lifespanMax],
        8,
      ),
    );
  }

  if (habitat && isDateLike(habitat)) {
    warnings.push(
      warning(
        'habitatLooksLikeDate',
        'habitat',
        'warn',
        `Did you mean to write "${habitat}" as the habitat?`,
        'That looks like a date.',
        [habitat],
        9,
      ),
    );
  }

  if (range && temporalPattern.test(range)) {
    warnings.push(
      warning(
        'rangeLooksTemporal',
        'rangeRegion',
        'warn',
        `Did you mean to write "${range}" as the range?`,
        'That mentions a month or season, which looks like breeding or activity time, not a place.',
        [range],
        10,
      ),
    );
  }

  if (range && /\d/u.test(range)) {
    warnings.push(
      warning(
        'rangeHasNumbers',
        'rangeRegion',
        'warn',
        `Did you mean to write "${range}" as the range?`,
        'The range contains numbers; it should name places only.',
        [range],
        11,
      ),
    );
  }

  if (range && looksLikeHabitat(range)) {
    warnings.push(
      warning(
        'rangeLooksLikeHabitat',
        'rangeRegion',
        'warn',
        `Did you mean to write "${range}" as the range?`,
        'That looks like a habitat description, not a place. It may belong under Habitat.',
        [range],
        12,
      ),
    );
  }

  addTextCutoffWarning(warnings, 'habitat', habitat);
  addTextCutoffWarning(warnings, 'rangeRegion', range);

  if (
    !animalClass &&
    [
      lengthMin,
      lengthMax,
      wingspanMin,
      wingspanMax,
      legSpanMin,
      legSpanMax,
      heightMin,
      heightMax,
      weightMin,
      weightMax,
      lifespanMin,
      lifespanMax,
    ].some((value) => value !== null)
  ) {
    warnings.push(
      warning(
        'classMissing',
        'taxonomicClass',
        'hint',
        'Did you mean to leave the class empty?',
        'Without a class the sizes and lifespan cannot be checked.',
        [
          animalClass,
          lengthMin,
          lengthMax,
          heightMin,
          heightMax,
          weightMin,
          weightMax,
          lifespanMin,
          lifespanMax,
        ],
        14,
      ),
    );
  }

  if (input.imported) {
    const missing: string[] = [];
    if (weightMin === null && weightMax === null) missing.push('weight');
    if (lengthMin === null && lengthMax === null) missing.push('length');
    if (lifespanMin === null && lifespanMax === null) missing.push('lifespan');
    if (!habitat) missing.push('habitat');
    if (!range) missing.push('range');
    if (!animalClass) missing.push('class');
    if (missing.length) {
      warnings.push(
        warning(
          'missingAfterImport',
          'general',
          'hint',
          `The import did not find: ${missing.join(', ')}.`,
          '',
          [
            input.imported,
            missing.join(','),
            weightMin,
            weightMax,
            lengthMin,
            lengthMax,
            lifespanMin,
            lifespanMax,
            habitat,
            range,
            animalClass,
          ],
          15,
        ),
      );
    }
  }

  warnings.sort((left, right) => {
    const fieldDifference = FIELD_ORDER.indexOf(left.field) - FIELD_ORDER.indexOf(right.field);
    return fieldDifference || left.ruleOrder - right.ruleOrder;
  });
  return warnings.map(({ ruleOrder: _ruleOrder, ...result }) => result);
}

function addSpreadWarning(
  warnings: Array<PlausibilityWarning & { ruleOrder: number }>,
  field: 'length' | 'wingspan' | 'legSpan' | 'height' | 'weight' | 'lifespan',
  min: number | null,
  max: number | null,
  unit: MeasurementUnit,
  threshold: number,
  ruleOrder: number,
): void {
  if (min === null || max === null || min <= 0 || max <= 0 || max / min <= threshold) return;
  const ratio = max / min;
  const kind = field as MeasurementKind;
  const fieldLabel = field === 'legSpan' ? 'leg span' : field;
  warnings.push(
    warning(
      'rangeSpread',
      field,
      'warn',
      `Did you mean to write ${displayMeasurement(min, kind, unit)} to ${displayMeasurement(max, kind, unit)} as the ${fieldLabel}?`,
      `The maximum is ${String(Number(ratio.toPrecision(3)))} times the minimum; check the units.`,
      [min, max, threshold],
      ruleOrder,
    ),
  );
}

function isDateLike(value: string): boolean {
  return (
    /^\d{1,4}[./-]\d{1,2}(?:[./-]\d{1,4})?$/u.test(value) ||
    /\b\d{4}-\d{2}-\d{2}\b/u.test(value) ||
    new RegExp(
      `(?<![\\p{L}\\p{N}])(?:${MONTH_NAMES.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])\\s+\\d{1,4}\\b`,
      'iu',
    ).test(value)
  );
}

function looksLikeHabitat(value: string): boolean {
  if (!habitatPattern.test(value)) return false;
  const words = value.match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.slice(1).every((word) => word === word.toLocaleLowerCase());
}

function addTextCutoffWarning(
  warnings: Array<PlausibilityWarning & { ruleOrder: number }>,
  field: 'habitat' | 'rangeRegion',
  value: string | null,
): void {
  if (
    !value ||
    !/(?:[,;(]|\b(?:in|of|and|or|the|with|from|to|at|on|by|for)\b(?:\s+(?:areas?|regions?))?)[.!?,;:)]*\s*$/iu.test(
      value,
    )
  )
    return;
  const displayField = field === 'habitat' ? 'habitat' : 'range';
  warnings.push(
    warning(
      'textCutOff',
      field,
      'warn',
      `Did you mean to write "${value}" as the ${displayField}?`,
      'The text looks cut off.',
      [value],
      13,
    ),
  );
}
