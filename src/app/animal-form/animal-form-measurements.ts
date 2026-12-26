import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { maxInUnit, toCanonical } from '../shared-form/unit-conversion';
import type { MeasurementKind, MeasurementUnit } from '../shared-form/unit-conversion';

export const MEASUREMENTS: Record<MeasurementKind, { min: string; max: string; unit: string }> = {
  length: { min: 'lengthMin', max: 'lengthMax', unit: 'lengthUnit' },
  wingspan: { min: 'wingspanMin', max: 'wingspanMax', unit: 'wingspanUnit' },
  legSpan: { min: 'legSpanMin', max: 'legSpanMax', unit: 'legSpanUnit' },
  height: { min: 'heightMin', max: 'heightMax', unit: 'heightUnit' },
  weight: { min: 'weightMin', max: 'weightMax', unit: 'weightUnit' },
  lifespan: { min: 'lifespanMin', max: 'lifespanMax', unit: 'lifespanUnit' },
};

export const DEFAULT_MEASUREMENT_ROWS: MeasurementKind[] = [
  'length',
  'height',
  'weight',
  'lifespan',
];

export function rangeRules(kind: MeasurementKind): ValidatorFn[] {
  return [
    Validators.min(0),
    (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;
      if (value === null || value === undefined || value === '') return null;
      const unit = control.parent?.get(MEASUREMENTS[kind].unit)?.value as
        MeasurementUnit | undefined;
      if (unit === undefined) return null;
      const actual = Number(value);
      if (!Number.isFinite(actual)) return { number: true };
      if (actual > 0 && toCanonical(actual, kind, unit) === 0) return { tooSmallToStore: true };
      const max = maxInUnit(kind, unit);
      return actual > max ? { max: { max, actual } } : null;
    },
  ];
}

export function roundInputValue(value: number | null, unit: MeasurementUnit): number | null {
  if (value === null) return null;
  const decimals = unit === 'month' || unit === 'year' ? 1 : 2;
  const formatted = new Intl.NumberFormat('en', { maximumFractionDigits: decimals }).format(value);
  const rounded = Number(formatted.replaceAll(',', ''));
  return value !== 0 && rounded === 0 ? Number(value.toPrecision(2)) : rounded;
}

const RANGES = Object.values(MEASUREMENTS).map(({ min, max }) => [min, max] as const);

export const minNotAboveMax: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const reversed = RANGES.filter(([min, max]) => {
    const low = group.get(min)?.value;
    const high = group.get(max)?.value;
    return low !== null && low !== '' && high !== null && high !== '' && Number(low) > Number(high);
  }).map(([min]) => min as string);
  return reversed.length > 0 ? { minAboveMax: reversed } : null;
};
