import type { MeasurementKind } from './unit-conversion';

export const CLASS_RESTRICTED_MEASUREMENT_FIELDS = {
  wingspan: ['bird', 'invertebrate'],
  legSpan: ['invertebrate'],
} as const;

type RestrictedMeasurementKind = keyof typeof CLASS_RESTRICTED_MEASUREMENT_FIELDS;

export function isMeasurementVisibleForClass(
  kind: MeasurementKind,
  taxonomicClass: string | null | undefined,
  min?: unknown,
  max?: unknown,
): boolean {
  const classes = CLASS_RESTRICTED_MEASUREMENT_FIELDS[kind as RestrictedMeasurementKind] as
    readonly string[] | undefined;
  if (!classes) return true;

  const normalizedClass = (taxonomicClass ?? '').trim().toLowerCase();
  return (
    classes.includes(normalizedClass) ||
    (min !== null && min !== undefined && min !== '') ||
    (max !== null && max !== undefined && max !== '')
  );
}

export function heightMeasurementLabel(taxonomicClass: string | null | undefined): string {
  return (taxonomicClass ?? '').trim().toLowerCase() === 'mammal' ? 'Shoulder height' : 'Height';
}
