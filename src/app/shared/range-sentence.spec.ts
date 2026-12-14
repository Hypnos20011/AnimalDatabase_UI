import { describe, expect, it } from 'vitest';
import { rangeSentence } from './range-sentence';

describe('rangeSentence', () => {
  it('adds the fixed prefix for each range kind without changing stored capitalization', () => {
    expect(rangeSentence({ rangeKind: 'foundIn', rangeRegion: 'Madagascar' })).toBe(
      'Found in Madagascar',
    );
    expect(
      rangeSentence({
        rangeKind: 'foundIn',
        rangeRegion: 'Western coasts of Central and South America, including the Galápagos Islands',
      }),
    ).toBe('Found in Western coasts of Central and South America, including the Galápagos Islands');
    expect(rangeSentence({ rangeKind: 'endemicTo', rangeRegion: 'Madagascar' })).toBe(
      'Endemic to Madagascar',
    );
  });

  it('keeps the plain range text when the kind is null and omits blank ranges', () => {
    expect(rangeSentence({ rangeKind: null, rangeRegion: 'Peru' })).toBe('Peru');
    expect(rangeSentence({ rangeKind: null, rangeRegion: null })).toBeNull();
    expect(rangeSentence({ rangeKind: 'foundIn', rangeRegion: '  ' })).toBeNull();
  });
});
