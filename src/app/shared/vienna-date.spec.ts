import { viennaDateKey } from './vienna-date';

describe('viennaDateKey', () => {
  it('uses the Vienna date around midnight UTC', () => {
    expect(viennaDateKey(new Date('2026-12-06T22:30:00Z'))).toBe('2026-12-06');
    expect(viennaDateKey(new Date('2026-12-06T23:30:00Z'))).toBe('2026-12-07');
  });

  it('accounts for daylight saving time', () => {
    expect(viennaDateKey(new Date('2026-07-01T21:30:00Z'))).toBe('2026-07-01');
    expect(viennaDateKey(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02');
  });
});
