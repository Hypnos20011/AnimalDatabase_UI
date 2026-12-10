const CODES: Record<string, string> = {
  'least concern': 'LC',
  'near threatened': 'NT',
  vulnerable: 'VU',
  endangered: 'EN',
  'critically endangered': 'CR',
  'extinct in the wild': 'EW',
  extinct: 'EX',
  'data deficient': 'DD',
  'not evaluated': 'NE',
};

export const IUCN_STATUSES_ORDER = [
  'least concern',
  'near threatened',
  'vulnerable',
  'endangered',
  'critically endangered',
  'extinct in the wild',
  'extinct',
  'data deficient',
  'not evaluated',
] as const;

export type IucnStatus = (typeof IUCN_STATUSES_ORDER)[number];

export function isKnownIucnStatus(
  status: string | null | undefined,
): status is IucnStatus {
  return IUCN_STATUSES_ORDER.includes((status ?? '').trim().toLowerCase() as IucnStatus);
}

export function iucnRank(status: string): number {
  const index = IUCN_STATUSES_ORDER.indexOf(status.trim().toLowerCase() as IucnStatus);
  if (index === -1) {
    return IUCN_STATUSES_ORDER.length;
  }
  return index;
}

export const NO_STATUS_CODE = '\u2014';

export function iucnCode(status: string | null | undefined): string {
  const key = status?.trim().toLowerCase() ?? '';
  return isKnownIucnStatus(key) ? CODES[key] : NO_STATUS_CODE;
}

export function iucnLabel(status: string | null | undefined): string {
  const key = status?.trim().toLowerCase() ?? '';
  return isKnownIucnStatus(key) ? key : '';
}