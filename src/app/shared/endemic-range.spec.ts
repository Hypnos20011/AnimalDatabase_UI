import { describe, expect, it } from 'vitest';
import { normalizeEndemicRange } from './endemic-range';

describe('normalizeEndemicRange', () => {
  it.each([
    ['lord howe island', 'Lord Howe Island'],
    ['madagascar', 'Madagascar'],
    ['são tomé', 'São Tomé'],
    ['  lord   howe island ', 'Lord Howe Island'],
    ['south africa, lesotho and eswatini', 'South Africa, Lesotho and Eswatini'],
    ['democratic republic of the congo', 'Democratic Republic of the Congo'],
    ['buru and the sula islands', 'Buru and the Sula Islands'],
    ['timor-leste', 'Timor-Leste'],
    ['isle of man', 'Isle of Man'],
    ['the isle of man', 'The Isle of Man'],
    ['USA', 'USA'],
    ["côte d'ivoire", "Côte D'ivoire"],
    ['\t  ', null],
  ])('normalizes %s to %s', (value, expected) => {
    expect(normalizeEndemicRange(value)).toBe(expected);
  });
});

