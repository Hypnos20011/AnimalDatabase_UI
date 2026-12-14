export function normalizeEndemicRange(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  return value
    .trim()
    .split(/\s+/u)
    .map((word) => word.split('-').map(titleCasePart).join('-'))
    .join(' ');
}

function titleCasePart(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}
