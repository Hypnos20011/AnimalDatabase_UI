import { describe, expect, it } from 'vitest';
import { displayLabel } from './display-labels';

describe('displayLabel', () => {
  it('uses the English class, habitat, and IUCN labels', () => {
    expect(displayLabel('class', 'Mammal')).toBe('Mammal');
    expect(displayLabel('habitat', 'tropical rainforest')).toBe('Tropical rainforest');
    expect(displayLabel('iucn', 'critically endangered')).toBe('Critically endangered');
    expect(displayLabel('iucn', 'not evaluated')).toBe('Not evaluated');
  });

  it('preserves unknown values', () => {
    expect(displayLabel('class', 'Unlisted class')).toBe('Unlisted class');
  });
});
