import { photoObjectPosition } from './photo-focus';

describe('photoObjectPosition', () => {
  it('uses the supplied fallback when focus is absent', () => {
    expect(photoObjectPosition(null, null, '50% 22%')).toBe('50% 22%');
  });

  it('formats zero, max, and custom focus points as percentages', () => {
    expect(photoObjectPosition(0, 0, '50% 22%')).toBe('0% 0%');
    expect(photoObjectPosition(100, 100, '50% 22%')).toBe('100% 100%');
    expect(photoObjectPosition(39.6, 14.6, '50% 22%')).toBe('40% 15%');
  });

  it('clamps API values to the visible photo bounds', () => {
    expect(photoObjectPosition(-1, 120, '50% 22%')).toBe('0% 100%');
  });

  it('uses the fallback when a focus value is not finite', () => {
    expect(photoObjectPosition(Number.NaN, 20, '50% 22%')).toBe('50% 22%');
    expect(photoObjectPosition(20, Number.POSITIVE_INFINITY, '50% 22%')).toBe('50% 22%');
  });
});
