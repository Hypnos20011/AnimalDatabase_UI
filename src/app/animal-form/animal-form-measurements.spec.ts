import { FormControl, FormGroup } from '@angular/forms';
import {
  DEFAULT_MEASUREMENT_ROWS,
  MEASUREMENTS,
  minNotAboveMax,
  rangeRules,
  roundInputValue,
} from './animal-form-measurements';

describe('animal form measurements', () => {
  it('keeps form field mappings and default rows together', () => {
    expect(MEASUREMENTS.legSpan).toEqual({
      min: 'legSpanMin',
      max: 'legSpanMax',
      unit: 'legSpanUnit',
    });
    expect(DEFAULT_MEASUREMENT_ROWS).toEqual(['length', 'height', 'weight', 'lifespan']);
  });

  it('rounds display values without erasing small non-zero measurements', () => {
    expect(roundInputValue(1.234, 'cm')).toBe(1.23);
    expect(roundInputValue(1.26, 'year')).toBe(1.3);
    expect(roundInputValue(0.0001, 'mm')).toBe(0.0001);
    expect(roundInputValue(null, 'cm')).toBeNull();
    expect(roundInputValue(0, 'cm')).toBe(0);
  });

  it('validates storage precision and unit-specific maximum values', () => {
    const lengthMin = new FormControl<number | string | null>(null, rangeRules('length'));
    const group = new FormGroup({
      lengthMin,
      lengthUnit: new FormControl('mm'),
    });

    lengthMin.setValue(0.0001);
    expect(lengthMin.hasError('tooSmallToStore')).toBe(true);

    group.controls.lengthUnit.setValue('cm');
    lengthMin.setValue(1000000);
    expect(lengthMin.getError('max')).toEqual({ max: 999999.999, actual: 1000000 });

    lengthMin.setValue('abc');
    expect(lengthMin.hasError('number')).toBe(true);

    lengthMin.setValue(-1);
    expect(lengthMin.hasError('min')).toBe(true);

    lengthMin.setValue('');
    expect(lengthMin.valid).toBe(true);
  });

  it('identifies reversed measurement ranges at the form level', () => {
    const group = new FormGroup(
      {
        lengthMin: new FormControl(10),
        lengthMax: new FormControl(5),
        weightMin: new FormControl<number | null>(4),
        weightMax: new FormControl<number | null>(null),
      },
      { validators: minNotAboveMax },
    );

    expect(group.errors).toEqual({ minAboveMax: ['lengthMin'] });

    group.controls.lengthMax.setValue(10);
    expect(group.errors).toBeNull();
  });
});
