import { describe, expect, it } from 'vitest';
import { checkAnimalPlausibility, type PlausibilityInput } from './animal-plausibility';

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
  habitatTypes: [],
  rangeRegion: null,
  imported: false,
};

function warnings(rangeRegion: string, rangeKind?: 'foundIn' | 'endemicTo') {
  return checkAnimalPlausibility({ ...base, rangeRegion, rangeKind });
}

describe('range plausibility warnings', () => {
  it.each([
    'Found in Madagascar',
    'endemic to Madagascar',
    'Native to southern and sub-Saharan Africa.',
    'Found only in Spain, Portugal and Morocco',
    'Only found in Madagascar',
    '\t native to\t Madagascar',
  ])('warns when the range already has a prefix: %s', (rangeRegion) => {
    expect(warnings(rangeRegion).find((item) => item.code === 'rangeHasPrefix')?.detail).toBe(
      'The range already starts with "Found in", "Found only in", "Only found in", "Endemic to" or "Native to". The page adds that prefix itself, so write just the place.',
    );
  });

  it('does not warn on a place without a prefix', () => {
    expect(warnings('Madagascar').some((item) => item.code === 'rangeHasPrefix')).toBe(false);
  });

  it.each([
    'South Africa, Lesotho and Eswatini',
    'Java, Bali and Timor',
    'South Africa, Lesotho, Eswatini, Botswana and Namibia',
  ])(
    'does not warn for a comma-separated place list: %s',
    (rangeRegion) => {
      expect(
        warnings(rangeRegion, 'endemicTo').some((item) => item.code === 'endemicRangeTooDetailed'),
      ).toBe(false);
    },
  );

  it('warns for detailed endemic ranges but not short places or found-in ranges', () => {
    expect(
      warnings('Madagascar, in forests', 'endemicTo').some(
        (item) => item.code === 'endemicRangeTooDetailed',
      ),
    ).toBe(true);
    expect(
      warnings('Madagascar, in lowland forests and on the island of Nosy Be', 'endemicTo').some(
        (item) => item.code === 'endemicRangeTooDetailed',
      ),
    ).toBe(true);
    expect(
      warnings('One two three four five six seven', 'endemicTo').some(
        (item) => item.code === 'endemicRangeTooDetailed',
      ),
    ).toBe(true);
    expect(
      warnings('Lord Howe Island', 'endemicTo').some(
        (item) => item.code === 'endemicRangeTooDetailed',
      ),
    ).toBe(false);
    expect(
      warnings('Madagascar, in lowland forests and on the island of Nosy Be', 'foundIn').some(
        (item) => item.code === 'endemicRangeTooDetailed',
      ),
    ).toBe(false);
  });
});
