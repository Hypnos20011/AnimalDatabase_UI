import {
  isKnownRangeArea,
  normalizeRangeArea,
  RANGE_AREA_IDS,
  rangeAreaLabel,
} from './range-areas';

describe('range areas', () => {
  it('labels every catalog id, including multi-word regions', () => {
    expect(RANGE_AREA_IDS).toContain('oceania');
    expect(rangeAreaLabel('africa')).toBe('Africa');
    expect(rangeAreaLabel('north america')).toBe('North America');
    expect(rangeAreaLabel('indian ocean')).toBe('Indian Ocean');
    expect(rangeAreaLabel('southeast asia')).toBe('Southeast Asia');
    expect(rangeAreaLabel('oceania')).toBe('Oceania');
  });

  it('normalizes case and surrounding space before labeling or matching', () => {
    expect(normalizeRangeArea('  North America ')).toBe('north america');
    expect(rangeAreaLabel('  INDIAN OCEAN ')).toBe('Indian Ocean');
    expect(isKnownRangeArea('  Africa ')).toBe(true);
    expect(isKnownRangeArea('oceania')).toBe(true);
  });

  it('keeps unknown values visible and rejects blank or missing ids', () => {
    expect(rangeAreaLabel('old-range-area')).toBe('old-range-area');
    expect(isKnownRangeArea('old-range-area')).toBe(false);
    expect(isKnownRangeArea('')).toBe(false);
    expect(isKnownRangeArea('   ')).toBe(false);
    expect(isKnownRangeArea(null)).toBe(false);
    expect(isKnownRangeArea(undefined)).toBe(false);
  });
});
