import { describe, expect, it } from 'vitest';
import { normalizeEndemicRange } from './endemic-range';

describe('normalizeEndemicRange', () => {
  it.each([
    ['lord howe island', 'Lord Howe Island'],
    ['madagascar', 'Madagascar'],
    ['são tomé', 'São Tomé'],
    ['  lord   howe island ', 'Lord Howe Island'],
    ['timor-leste', 'Timor-Leste'],
    ['isle of man', 'Isle Of Man'],
    ["côte d'ivoire", "Côte D'ivoire"],
    ['\t  ', null],
  ])('normalizes %s to %s', (value, expected) => {
    expect(normalizeEndemicRange(value)).toBe(expected);
  });
});
