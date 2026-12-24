import { heightMeasurementLabel, isMeasurementVisibleForClass } from './measurement-fields';

describe('isMeasurementVisibleForClass', () => {
  it('always shows unrestricted measurements', () => {
    expect(isMeasurementVisibleForClass('length', 'mammal')).toBe(true);
    expect(isMeasurementVisibleForClass('height', null)).toBe(true);
    expect(isMeasurementVisibleForClass('weight', 'bird')).toBe(true);
    expect(isMeasurementVisibleForClass('lifespan', undefined)).toBe(true);
  });

  it('shows wingspan for birds and invertebrates and hides it for other empty classes', () => {
    expect(isMeasurementVisibleForClass('wingspan', 'bird')).toBe(true);
    expect(isMeasurementVisibleForClass('wingspan', 'invertebrate')).toBe(true);
    expect(isMeasurementVisibleForClass('wingspan', 'mammal')).toBe(false);
    expect(isMeasurementVisibleForClass('wingspan', 'reptile')).toBe(false);
    expect(isMeasurementVisibleForClass('wingspan', null)).toBe(false);
  });

  it('shows leg span only for invertebrates when no stored values exist', () => {
    expect(isMeasurementVisibleForClass('legSpan', 'invertebrate')).toBe(true);
    expect(isMeasurementVisibleForClass('legSpan', 'bird')).toBe(false);
    expect(isMeasurementVisibleForClass('legSpan', 'mammal')).toBe(false);
  });

  it('keeps a class-restricted field visible when a stored bound is present, including zero', () => {
    expect(isMeasurementVisibleForClass('wingspan', 'mammal', 0, null)).toBe(true);
    expect(isMeasurementVisibleForClass('wingspan', 'mammal', null, 500)).toBe(true);
    expect(isMeasurementVisibleForClass('legSpan', 'bird', null, 0)).toBe(true);
  });

  it('does not treat blank bounds as stored measurements', () => {
    expect(isMeasurementVisibleForClass('wingspan', 'mammal', '', '')).toBe(false);
    expect(isMeasurementVisibleForClass('wingspan', 'mammal', null, undefined)).toBe(false);
  });

  it('matches restricted classes after trimming and lowercasing', () => {
    expect(isMeasurementVisibleForClass('wingspan', '  Bird ')).toBe(true);
    expect(isMeasurementVisibleForClass('legSpan', 'INVERTEBRATE')).toBe(true);
    expect(isMeasurementVisibleForClass('wingspan', ' Mammal ')).toBe(false);
  });
});

describe('heightMeasurementLabel', () => {
  it('uses shoulder height for mammals and height for every other class', () => {
    expect(heightMeasurementLabel('mammal')).toBe('Shoulder height');
    expect(heightMeasurementLabel('  Mammal ')).toBe('Shoulder height');
    expect(heightMeasurementLabel('bird')).toBe('Height');
    expect(heightMeasurementLabel(null)).toBe('Height');
    expect(heightMeasurementLabel(undefined)).toBe('Height');
  });
});
