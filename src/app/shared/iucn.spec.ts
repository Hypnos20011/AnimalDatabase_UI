import { IUCN_STATUSES_ORDER, NO_STATUS_CODE, iucnCode, iucnLabel, iucnRank } from './iucn';

describe('iucnCode', () => {
  it('maps every IUCN status to its two-letter code', () => {
    expect(iucnCode('least concern')).toBe('LC');
    expect(iucnCode('near threatened')).toBe('NT');
    expect(iucnCode('vulnerable')).toBe('VU');
    expect(iucnCode('endangered')).toBe('EN');
    expect(iucnCode('critically endangered')).toBe('CR');
    expect(iucnCode('extinct in the wild')).toBe('EW');
    expect(iucnCode('extinct')).toBe('EX');
    expect(iucnCode('data deficient')).toBe('DD');
    expect(iucnCode('not evaluated')).toBe('NE');
  });

  it('ignores case and surrounding spaces', () => {
    expect(iucnCode('  Critically Endangered ')).toBe('CR');
  });

  it('shows a dash when there is no status', () => {
    expect(iucnCode(null)).toBe(NO_STATUS_CODE);
    expect(iucnCode(undefined)).toBe(NO_STATUS_CODE);
    expect(iucnCode('   ')).toBe(NO_STATUS_CODE);
  });

  it('uses the no-status code for an unrecognized status', () => {
    expect(iucnCode('rare')).toBe(NO_STATUS_CODE);
  });

  it('orders not evaluated after data deficient and before unknown statuses', () => {
    expect(iucnRank('not evaluated')).toBe(IUCN_STATUSES_ORDER.indexOf('data deficient') + 1);
    expect(iucnRank('not evaluated')).toBeLessThan(iucnRank('unrecognised'));
  });
});

describe('iucnLabel', () => {
  it('spells the status out for screen readers', () => {
    expect(iucnLabel('Endangered')).toBe('endangered');
    expect(iucnLabel(null)).toBe('');
    expect(iucnLabel('unknown')).toBe('');
  });
});