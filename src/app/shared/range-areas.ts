export const RANGE_AREA_IDS = [
  'worldwide',
  'africa',
  'antarctica',
  'asia',
  'southeast asia',
  'europe',
  'north america',
  'south america',
  'australia',
  'new zealand',
  'new guinea',
  'pacific islands',
  'atlantic ocean',
  'pacific ocean',
  'indian ocean',
  'arctic ocean',
  'southern ocean',
  'oceania',
] as const;

export type RangeAreaId = (typeof RANGE_AREA_IDS)[number];

const RANGE_AREA_LABELS: Record<string, string> = {
  worldwide: 'Worldwide',
  africa: 'Africa',
  antarctica: 'Antarctica',
  asia: 'Asia',
  'southeast asia': 'Southeast Asia',
  europe: 'Europe',
  'north america': 'North America',
  'south america': 'South America',
  australia: 'Australia',
  'new zealand': 'New Zealand',
  'new guinea': 'New Guinea',
  'pacific islands': 'Pacific Islands',
  'atlantic ocean': 'Atlantic Ocean',
  'pacific ocean': 'Pacific Ocean',
  'indian ocean': 'Indian Ocean',
  'arctic ocean': 'Arctic Ocean',
  'southern ocean': 'Southern Ocean',
  oceania: 'Oceania',
};

export function isKnownRangeArea(value: string | null | undefined): boolean {
  const id = value?.trim().toLowerCase() ?? '';
  return Object.prototype.hasOwnProperty.call(RANGE_AREA_LABELS, id);
}

export function rangeAreaLabel(value: string): string {
  const id = value.trim().toLowerCase();
  return RANGE_AREA_LABELS[id] ?? value;
}

export function normalizeRangeArea(value: string): string {
  return value.trim().toLowerCase();
}
