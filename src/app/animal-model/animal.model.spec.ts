import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_PATTERN_OPTIONS,
  DANGER_LEVEL_OPTIONS,
  RANGE_KIND_OPTIONS,
  SKITTISHNESS_OPTIONS,
} from './animal.model';

describe('animal game and range field options', () => {
  it('keeps API tokens and display labels explicit', () => {
    expect(DANGER_LEVEL_OPTIONS.map(({ value }) => value)).toEqual([
      'Harmless',
      'Mild',
      'Venomous',
      'Dangerous',
    ]);
    expect(DANGER_LEVEL_OPTIONS[1].label).toBe('Mild (painful bite or sting)');
    expect(ACTIVITY_PATTERN_OPTIONS.map(({ value }) => value)).toEqual([
      'Diurnal',
      'Nocturnal',
      'Crepuscular',
      'Cathemeral',
    ]);
    expect(SKITTISHNESS_OPTIONS.map(({ value }) => value)).toEqual(['Low', 'Medium', 'High']);
    expect(RANGE_KIND_OPTIONS).toEqual([
      { value: 'foundIn', label: 'Found in' },
      { value: 'endemicTo', label: 'Endemic to' },
    ]);
  });
});
