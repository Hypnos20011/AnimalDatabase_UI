import { describe, expect, it } from 'vitest';
import {
  checkAnimalPlausibility,
  PLAUSIBILITY_LIMITS,
  LEGSPAN_CLASSES,
  LEGSPAN_LIMITS_MM,
  WINGSPAN_CLASSES,
  WINGSPAN_LIMITS_MM,
  type PlausibilityInput,
  type PlausibilityWarning,
} from './animal-plausibility';

const base: PlausibilityInput = {
  taxonomicClass: 'mammal',
  lengthMmMin: null,
  lengthMmMax: null,
  wingspanMmMin: null,
  wingspanMmMax: null,
  legSpanMmMin: null,
  legSpanMmMax: null,
  heightMmMin: null,
  heightMmMax: null,
  weightGramsMin: null,
  weightGramsMax: null,
  lifespanMonthsMin: null,
  lifespanMonthsMax: null,
  lengthUnit: 'cm',
  wingspanUnit: 'cm',
  legSpanUnit: 'cm',
  heightUnit: 'cm',
  weightUnit: 'kg',
  lifespanUnit: 'year',
  habitat: null,
  rangeRegion: null,
  imported: false,
};

function check(overrides: Partial<PlausibilityInput> = {}): PlausibilityWarning[] {
  return checkAnimalPlausibility({ ...base, ...overrides });
}

function codes(overrides: Partial<PlausibilityInput> = {}): string[] {
  return check(overrides).map(({ code }) => code);
}

function warningFor(code: string, overrides: Partial<PlausibilityInput> = {}): PlausibilityWarning {
  const found = check(overrides).find((warning) => warning.code === code);
  if (!found) throw new Error(`Expected ${code} warning`);
  return found;
}

describe('checkAnimalPlausibility', () => {
  it('exports the requested biological plausibility ceilings', () => {
    expect(PLAUSIBILITY_LIMITS).toEqual({
      mammal: { lifespan: 1200, weight: 200000000, length: 35000, height: 6500 },
      bird: { lifespan: 1000, weight: 200000, length: 3500, height: 3000 },
      reptile: { lifespan: 2400, weight: 1500000, length: 10000, height: 3000 },
      amphibian: { lifespan: 1200, weight: 100000, length: 2200, height: 1000 },
      fish: { lifespan: 1200, weight: 40000000, length: 20000, height: 5000 },
      invertebrate: { lifespan: 1200, weight: 1000000, length: 20000, height: 5000 },
    });
  });

  it('checks lifespan, weight and length ceiling boundaries for every class', () => {
    for (const [animalClass, limits] of Object.entries(PLAUSIBILITY_LIMITS)) {
      expect(
        codes({ taxonomicClass: animalClass, lifespanMonthsMax: limits.lifespan }),
      ).not.toContain('lifespanTooLong');
      expect(
        codes({ taxonomicClass: animalClass, lifespanMonthsMax: limits.lifespan + 0.1 }),
      ).toContain('lifespanTooLong');
      expect(codes({ taxonomicClass: animalClass, weightGramsMax: limits.weight })).not.toContain(
        'weightOutOfRange',
      );
      expect(codes({ taxonomicClass: animalClass, weightGramsMax: limits.weight + 0.1 })).toContain(
        'weightOutOfRange',
      );
      expect(codes({ taxonomicClass: animalClass, lengthMmMax: limits.length })).not.toContain(
        'lengthOutOfRange',
      );
      expect(codes({ taxonomicClass: animalClass, lengthMmMax: limits.length + 0.1 })).toContain(
        'lengthOutOfRange',
      );
    }
  });

  it('exports wingspan classes and separate maximum limits', () => {
    expect(WINGSPAN_CLASSES).toEqual(['bird', 'invertebrate']);
    expect(WINGSPAN_LIMITS_MM).toEqual({ bird: 4000, invertebrate: 450 });
    expect(PLAUSIBILITY_LIMITS).not.toHaveProperty('wingspan');
  });

  it('checks wingspan limits, class mismatches, length ratios and range spread', () => {
    expect(codes({ taxonomicClass: 'bird', lengthMmMax: 1300, wingspanMmMax: 2870 })).not.toContain(
      'wingspanOutOfRange',
    );
    expect(codes({ taxonomicClass: 'bird', lengthMmMax: 1300, wingspanMmMax: 2870 })).not.toContain(
      'wingspanLengthMismatch',
    );
    expect(codes({ taxonomicClass: 'bird', lengthMmMax: 2500, wingspanMmMax: 2000 })).not.toContain(
      'wingspanLengthMismatch',
    );
    expect(codes({ taxonomicClass: 'bird', wingspanMmMax: 4000 })).not.toContain(
      'wingspanOutOfRange',
    );
    expect(codes({ taxonomicClass: 'bird', wingspanMmMax: 4000.1 })).toContain(
      'wingspanOutOfRange',
    );
    expect(codes({ taxonomicClass: 'bird', wingspanMmMax: 49 })).toContain('wingspanOutOfRange');
    expect(
      codes({ taxonomicClass: 'invertebrate', lengthMmMax: 60, wingspanMmMax: 90 }),
    ).not.toContain('wingspanLengthMismatch');
    expect(
      codes({ taxonomicClass: 'invertebrate', lengthMmMax: 60, wingspanMmMax: 900 }),
    ).toContain('wingspanOutOfRange');
    expect(codes({ taxonomicClass: 'invertebrate', wingspanMmMax: 450 })).not.toContain(
      'wingspanOutOfRange',
    );
    expect(codes({ taxonomicClass: 'bird', lengthMmMax: 1000, wingspanMmMax: 499 })).toContain(
      'wingspanLengthMismatch',
    );
    expect(codes({ taxonomicClass: 'bird', lengthMmMax: 1000, wingspanMmMax: 500 })).not.toContain(
      'wingspanLengthMismatch',
    );
    expect(codes({ taxonomicClass: 'bird', lengthMmMax: 100, wingspanMmMax: 501 })).toContain(
      'wingspanLengthMismatch',
    );
    expect(
      codes({ taxonomicClass: 'invertebrate', lengthMmMax: 100, wingspanMmMax: 29 }),
    ).toContain('wingspanLengthMismatch');
    expect(
      codes({ taxonomicClass: 'invertebrate', lengthMmMax: 100, wingspanMmMax: 1001 }),
    ).toContain('wingspanLengthMismatch');
    expect(codes({ taxonomicClass: 'reptile', wingspanMmMax: 100 })).toContain(
      'wingspanUnusualForClass',
    );
    expect(codes({ taxonomicClass: 'bird', wingspanMmMin: 10, wingspanMmMax: 160 })).toContain(
      'rangeSpread',
    );
    expect(codes({ taxonomicClass: 'bird', wingspanMmMin: 10, wingspanMmMax: 150 })).not.toContain(
      'rangeSpread',
    );
    const warning = warningFor('wingspanOutOfRange', {
      taxonomicClass: 'bird',
      wingspanMmMax: 5000,
      wingspanUnit: 'm',
    });
    expect(warning.question).toBe('Did you mean to write 5 m as the maximum wingspan?');
    expect(warning.key).toBe(
      warningFor('wingspanOutOfRange', {
        taxonomicClass: 'bird',
        wingspanMmMax: 5000,
        wingspanUnit: 'cm',
      }).key,
    );
  });

  it('counts wingspan as a value for the missing-class hint without changing its key inputs', () => {
    const result = warningFor('classMissing', {
      taxonomicClass: null,
      wingspanMmMax: 250,
    });
    expect(result.field).toBe('taxonomicClass');
    expect(result.severity).toBe('hint');
    expect(result.key).toBe(`classMissing|taxonomicClass|${Array(9).fill('').join('|')}`);
  });

  it('exports the leg span class and maximum limit', () => {
    expect(LEGSPAN_CLASSES).toEqual(['invertebrate']);
    expect(LEGSPAN_LIMITS_MM).toEqual({ invertebrate: 4500 });
  });

  it('checks leg span boundaries, body-length mismatch, unusual classes and range spread', () => {
    expect(codes({ taxonomicClass: 'invertebrate', legSpanMmMax: 4500 })).not.toContain(
      'legSpanOutOfRange',
    );
    expect(codes({ taxonomicClass: 'invertebrate', legSpanMmMax: 4500.1 })).toContain(
      'legSpanOutOfRange',
    );
    expect(
      warningFor('legSpanOutOfRange', {
        taxonomicClass: 'invertebrate',
        legSpanMmMax: 4501,
      }).question,
    ).toContain('maximum leg span');

    expect(codes({ legSpanMmMax: 99, lengthMmMax: 100 })).toContain('legSpanLengthMismatch');
    expect(codes({ legSpanMmMax: 100, lengthMmMax: 100 })).not.toContain('legSpanLengthMismatch');
    expect(codes({ legSpanMmMax: 10000, lengthMmMax: 1 })).not.toContain('legSpanLengthMismatch');

    expect(codes({ taxonomicClass: 'mammal', legSpanMmMax: 100 })).toContain(
      'legSpanUnusualForClass',
    );
    expect(codes({ taxonomicClass: 'invertebrate', legSpanMmMax: 100 })).not.toContain(
      'legSpanUnusualForClass',
    );
    expect(
      codes({ taxonomicClass: 'invertebrate', legSpanMmMin: 10, legSpanMmMax: 160 }),
    ).toContain('rangeSpread');
    expect(
      codes({ taxonomicClass: 'invertebrate', legSpanMmMin: 10, legSpanMmMax: 150 }),
    ).not.toContain('rangeSpread');
  });

  it('counts leg span for the missing-class hint and preserves its key', () => {
    const result = warningFor('classMissing', {
      taxonomicClass: null,
      legSpanMmMax: 250,
    });
    expect(result.field).toBe('taxonomicClass');
    expect(result.severity).toBe('hint');
    expect(result.key).toBe(`classMissing|taxonomicClass|${Array(9).fill('').join('|')}`);
  });

  it('does not apply class ceilings or class-dependent checks to an unknown class', () => {
    expect(
      codes({
        taxonomicClass: 'unknown class',
        lifespanMonthsMax: 3000,
        weightGramsMax: 300000000,
        lengthMmMax: 40000,
        heightMmMax: 10000,
      }),
    ).not.toContain('lifespanTooLong');
    expect(
      codes({ taxonomicClass: 'unknown class', weightGramsMax: 700000, lengthMmMax: 1000 }),
    ).not.toContain('sizeMismatch');
    expect(
      codes({
        taxonomicClass: null,
        weightGramsMax: 200000,
        lengthMmMax: 1250,
      }),
    ).not.toContain('sizeMismatch');
    expect(codes({ taxonomicClass: null, weightGramsMax: 0.5 })).not.toContain('weightOutOfRange');
    expect(codes({ taxonomicClass: null, lengthMmMax: 10 })).not.toContain('lengthOutOfRange');
  });

  it('flags the class-specific lower weight and length bounds and the height ceiling', () => {
    for (const animalClass of ['mammal', 'bird', 'reptile']) {
      expect(codes({ taxonomicClass: animalClass, lengthMmMax: 24.9 })).toContain(
        'lengthOutOfRange',
      );
      expect(codes({ taxonomicClass: animalClass, lengthMmMax: 25 })).not.toContain(
        'lengthOutOfRange',
      );
    }
    expect(codes({ taxonomicClass: 'amphibian', lengthMmMax: 1 })).not.toContain(
      'lengthOutOfRange',
    );
    expect(codes({ taxonomicClass: 'mammal', weightGramsMax: 0.9 })).toContain('weightOutOfRange');
    expect(codes({ taxonomicClass: 'invertebrate', weightGramsMax: 0.9 })).not.toContain(
      'weightOutOfRange',
    );
    expect(codes({ taxonomicClass: 'mammal', heightMmMax: 6500 })).not.toContain('heightTooLarge');
    expect(codes({ taxonomicClass: 'mammal', heightMmMax: 6500.1 })).toContain('heightTooLarge');
  });

  it('echoes canonical measurements in the selected input units', () => {
    expect(
      warningFor('sizeMismatch', {
        lengthMmMax: 500,
        weightGramsMax: 80000,
        weightUnit: 'kg',
      }).question,
    ).toContain('80 kg');
    expect(
      warningFor('sizeMismatch', {
        lengthMmMax: 500,
        weightGramsMax: 80000,
        weightUnit: 'g',
      }).question,
    ).toContain('80000 g');
    expect(
      warningFor('lifespanTooLong', {
        lifespanMonthsMax: 3000,
        lifespanUnit: 'year',
      }).question,
    ).toContain('250 years');
    expect(
      warningFor('lifespanTooLong', {
        lifespanMonthsMax: 3000,
        lifespanUnit: 'month',
      }).question,
    ).toContain('3000 months');
    expect(warningFor('lifespanTooLong', { lifespanMonthsMax: 3000 }).detail).toContain(
      'stored as 3000 months',
    );
  });

  it('keeps warning keys stable across display-unit changes', () => {
    const cases: Array<[string, Partial<PlausibilityInput>, Partial<PlausibilityInput>]> = [
      [
        'lifespanTooLong',
        { lifespanMonthsMax: 3000, lifespanUnit: 'year' },
        { lifespanMonthsMax: 3000, lifespanUnit: 'month' },
      ],
      [
        'lifespanLongForSmallAnimal',
        { lifespanMonthsMax: 700, lifespanUnit: 'year', weightGramsMax: 40, weightUnit: 'kg' },
        { lifespanMonthsMax: 700, lifespanUnit: 'month', weightGramsMax: 40, weightUnit: 'g' },
      ],
      [
        'lifespanShortForSize',
        { lifespanMonthsMax: 24, lifespanUnit: 'year', weightGramsMax: 60000, weightUnit: 'kg' },
        { lifespanMonthsMax: 24, lifespanUnit: 'month', weightGramsMax: 60000, weightUnit: 'g' },
      ],
      [
        'weightOutOfRange',
        { weightGramsMax: 200000001, weightUnit: 'kg' },
        { weightGramsMax: 200000001, weightUnit: 'g' },
      ],
      [
        'lengthOutOfRange',
        { lengthMmMax: 35001, lengthUnit: 'm' },
        { lengthMmMax: 35001, lengthUnit: 'mm' },
      ],
      [
        'heightTooLarge',
        { heightMmMax: 6501, heightUnit: 'm' },
        { heightMmMax: 6501, heightUnit: 'mm' },
      ],
      [
        'sizeMismatch',
        { lengthMmMax: 1250, lengthUnit: 'cm', weightGramsMax: 2, weightUnit: 'kg' },
        { lengthMmMax: 1250, lengthUnit: 'mm', weightGramsMax: 2, weightUnit: 'g' },
      ],
      [
        'rangeSpread',
        { lengthMmMin: 1, lengthMmMax: 16, lengthUnit: 'cm' },
        { lengthMmMin: 1, lengthMmMax: 16, lengthUnit: 'mm' },
      ],
      [
        'rangeSpread',
        { heightMmMin: 1, heightMmMax: 16, heightUnit: 'cm' },
        { heightMmMin: 1, heightMmMax: 16, heightUnit: 'mm' },
      ],
      [
        'rangeSpread',
        { weightGramsMin: 2, weightGramsMax: 16000, weightUnit: 'kg' },
        { weightGramsMin: 2, weightGramsMax: 16000, weightUnit: 'g' },
      ],
      [
        'rangeSpread',
        { lifespanMonthsMin: 1, lifespanMonthsMax: 16, lifespanUnit: 'year' },
        { lifespanMonthsMin: 1, lifespanMonthsMax: 16, lifespanUnit: 'month' },
      ],
    ];

    for (const [code, first, second] of cases) {
      expect(warningFor(code, first).key).toBe(warningFor(code, second).key);
    }
    expect(
      warningFor('lifespanInMonthsHint', {
        lifespanMonthsMax: 250,
        lifespanUnit: 'month',
      }).key,
    ).toBe('lifespanInMonthsHint|lifespan|250');
    expect(warningFor('classMissing', { taxonomicClass: ' ', lengthMmMax: 10 }).key).toBe(
      warningFor('classMissing', { taxonomicClass: null, lengthMmMax: 10 }).key,
    );
  });

  it('distinguishes an unusually long lifespan from a likely years-as-months entry', () => {
    expect(warningFor('lifespanTooLong', { lifespanMonthsMax: 3000 }).question).toContain(
      'Did you mean to write 250 years',
    );
    expect(codes({ lifespanMonthsMax: 250, lifespanUnit: 'month' })).toEqual([
      'lifespanInMonthsHint',
    ]);
    expect(
      warningFor('lifespanInMonthsHint', {
        lifespanMonthsMax: 250,
        lifespanUnit: 'month',
      }),
    ).toMatchObject({
      field: 'lifespan',
      severity: 'hint',
      question: '250 months is 20.8 years.',
      detail: '',
    });
    expect(codes({ lifespanMonthsMax: 24, weightGramsMax: 60000 })).toContain(
      'lifespanShortForSize',
    );
    expect(codes({ lifespanMonthsMax: 600, weightGramsMax: 60000 })).not.toContain(
      'lifespanShortForSize',
    );
  });

  it('flags long lifespans for small animals, but allows the naked mole-rat value', () => {
    expect(codes({ lifespanMonthsMax: 600.1, weightGramsMax: 40 })).toContain(
      'lifespanLongForSmallAnimal',
    );
    expect(codes({ lifespanMonthsMax: 444, weightGramsMax: 80 })).not.toContain(
      'lifespanLongForSmallAnimal',
    );
  });

  it('checks size mismatch using the specified density thresholds', () => {
    expect(codes({ lengthMmMax: 1250, weightGramsMax: 2 })).toContain('sizeMismatch');
    expect(codes({ lengthMmMax: 1250, weightGramsMax: 2000 })).not.toContain('sizeMismatch');
    expect(codes({ lengthMmMax: 1000, weightGramsMax: 0.01 })).toContain('sizeMismatch');
    expect(codes({ lengthMmMax: 1000, weightGramsMax: 700000 })).toContain('sizeMismatch');
    expect(codes({ lengthMmMax: 1000, weightGramsMax: 100 })).not.toContain('sizeMismatch');
    expect(
      warningFor('sizeMismatch', {
        lengthMmMax: 1250,
        weightGramsMax: 2,
        weightUnit: 'g',
      }).question,
    ).toBe('Did you mean to write 2 g for an animal that is 125 cm long?');
  });

  it('warns about unusually wide min/max ranges without flagging ordinary spreads', () => {
    expect(codes({ weightGramsMin: 2, weightGramsMax: 16000 })).toContain('rangeSpread');
    expect(codes({ weightGramsMin: 2000, weightGramsMax: 16000 })).not.toContain('rangeSpread');
    expect(codes({ lengthMmMin: 1, lengthMmMax: 16 })).toContain('rangeSpread');
    expect(codes({ heightMmMin: 1, heightMmMax: 16 })).toContain('rangeSpread');
    expect(codes({ lifespanMonthsMin: 1, lifespanMonthsMax: 16 })).toContain('rangeSpread');
    expect(
      warningFor('rangeSpread', { weightGramsMin: 2, weightGramsMax: 16000 }).question,
    ).toContain('Did you mean to write 0.002 kg to 16 kg as the weight?');
  });

  it('detects temporal words with whole-word boundaries', () => {
    for (const value of [
      'February and March',
      'Breeding season: April to June',
      'Breeding season in May',
      'during summer',
    ]) {
      expect(codes({ rangeRegion: value })).toContain('rangeLooksTemporal');
    }
    for (const value of ['Maya highlands', 'Winterberg, Central Europe', 'Sub-Saharan Africa']) {
      expect(codes({ rangeRegion: value })).not.toContain('rangeLooksTemporal');
    }
  });

  it('flags numbers and habitat descriptions only in the range field', () => {
    expect(codes({ rangeRegion: '3,000 m' })).toContain('rangeHasNumbers');
    expect(codes({ habitat: 'up to 3,000 m' })).not.toContain('rangeHasNumbers');
    expect(codes({ rangeRegion: 'Closed-canopy tropical forests' })).toContain(
      'rangeLooksLikeHabitat',
    );
    expect(codes({ rangeRegion: 'Tropical jungles with dense undergrowth' })).toContain(
      'rangeLooksLikeHabitat',
    );
    for (const value of [
      'Central and South America',
      'Namib Desert of southwestern Africa',
      'West and Central African rainforests, including the Atlantic island of Bioko',
    ]) {
      expect(codes({ rangeRegion: value })).not.toContain('rangeLooksLikeHabitat');
    }
  });

  it('detects date-like habitat text and cut-off habitat or range text after trimming', () => {
    for (const value of ['2024-03-01', 'March 5']) {
      expect(codes({ habitat: value })).toContain('habitatLooksLikeDate');
    }
    expect(codes({ habitat: 'Humid montane forest' })).not.toContain('habitatLooksLikeDate');
    expect(
      codes({
        habitat:
          '  Montane shrublands and grasslands, rocky outcrops, scree slopes and ravines in areas  ',
      }),
    ).toContain('textCutOff');
    expect(codes({ rangeRegion: 'Central America, ' })).toContain('textCutOff');
    expect(warningFor('habitatLooksLikeDate', { habitat: '  March 5  ' }).question).toBe(
      'Did you mean to write "March 5" as the habitat?',
    );
  });

  it('adds a missing-class hint when measurements are present and skips class-based checks', () => {
    const results = check({ taxonomicClass: ' ', weightGramsMax: 300000000, lengthMmMax: 40000 });
    expect(results.map(({ code }) => code)).toEqual(['classMissing']);
    expect(results[0]).toMatchObject({ field: 'taxonomicClass', severity: 'hint' });
    expect(results[0].question).toBe('Did you mean to leave the class empty?');
  });

  it('reports absent measurements and fields after an import, but ignores height', () => {
    const results = check({ imported: true, habitat: 'forest' });
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      code: 'missingAfterImport',
      field: 'general',
      severity: 'hint',
      question: 'The import did not find: weight, length, lifespan, range.',
      detail: '',
    });
    expect(check({ imported: false, habitat: 'forest' })).toEqual([]);
  });

  it('keeps warning order deterministic by field and rule, with value-sensitive keys', () => {
    const input = {
      lengthMmMax: 40000,
      heightMmMax: 7000,
      weightGramsMax: null,
      lifespanMonthsMax: 2000,
      habitat: 'March 5',
      rangeRegion: '3,000 m',
      imported: true,
    };
    const first = check(input);
    expect(first.map(({ field }) => field)).toEqual([
      'general',
      'length',
      'height',
      'lifespan',
      'habitat',
      'rangeRegion',
    ]);
    expect(check(input)).toEqual(first);
    expect(warningFor('lifespanTooLong', { lifespanMonthsMax: 3000 }).key).not.toBe(
      warningFor('lifespanTooLong', { lifespanMonthsMax: 3000.1 }).key,
    );
    expect(
      first.every(
        ({ question }) =>
          question.startsWith('Did you mean to write') ||
          question.startsWith('The import did not find:'),
      ),
    ).toBe(true);
  });

  it('treats nullish, non-finite, and blank values as absent', () => {
    const invalidValues = checkAnimalPlausibility({
      ...base,
      lifespanMonthsMax: Number.NaN,
      lengthMmMax: Number.POSITIVE_INFINITY,
      weightGramsMax: Number.NEGATIVE_INFINITY,
      taxonomicClass: undefined as unknown as string | null,
      habitat: '   ',
      rangeRegion: null,
    });
    expect(invalidValues).toEqual([]);
  });

  it('does not warn on representative live animals', () => {
    const animals: Array<Partial<PlausibilityInput>> = [
      {
        taxonomicClass: 'mammal',
        lengthMmMax: 1580,
        weightGramsMax: 80000,
        lifespanMonthsMax: 276,
      },
      {
        taxonomicClass: 'mammal',
        lengthMmMax: 1000,
        weightGramsMax: 30000,
        lifespanMonthsMax: 132,
      },
      {
        taxonomicClass: 'amphibian',
        lengthMmMax: 300,
        weightGramsMax: 100,
        lifespanMonthsMax: 180,
      },
      {
        taxonomicClass: 'mammal',
        lengthMmMax: 5000,
        weightGramsMax: 1600000,
        lifespanMonthsMax: 600,
      },
      {
        taxonomicClass: 'mammal',
        lengthMmMax: 2500,
        weightGramsMax: 250000,
        lifespanMonthsMax: 360,
      },
      {
        taxonomicClass: 'mammal',
        lengthMmMax: 950,
        weightGramsMax: 4500,
        lifespanMonthsMax: 240,
        rangeRegion: 'Central and South America',
      },
      {
        taxonomicClass: 'reptile',
        lengthMmMax: 1300,
        weightGramsMax: 400000,
        lifespanMonthsMax: 2300,
      },
      { taxonomicClass: 'mammal', lengthMmMax: 100, weightGramsMax: 80, lifespanMonthsMax: 444 },
      { taxonomicClass: 'bird', lengthMmMax: 57, weightGramsMax: 2 },
      { taxonomicClass: 'bird', lengthMmMax: 2800, weightGramsMax: 156000, lifespanMonthsMax: 600 },
      { taxonomicClass: 'reptile', lengthMmMax: 6000, weightGramsMax: 121000 },
      { taxonomicClass: 'fish', lengthMmMax: 700, weightGramsMax: 9500 },
    ];

    for (const animal of animals) {
      expect(check(animal).filter(({ severity }) => severity === 'warn')).toEqual([]);
    }
  });
});
