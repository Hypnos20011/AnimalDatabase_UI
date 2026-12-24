import { Animal } from '../animal-model/animal.model';
import { featuredForDate, FEATURED_EPOCH } from './featured-rotation';

function animal(id: number, createdAt: string, status = 'approved'): Animal {
  return { id, createdAt, status } as unknown as Animal;
}

function dateFor(day: number): string {
  return new Date(Date.UTC(2026, 10, 30 + day)).toISOString().slice(0, 10);
}

describe('featuredForDate', () => {
  it('returns the same selection for identical input', () => {
    const animals = Array.from({ length: 25 }, (_, index) =>
      animal(index + 1, `2026-11-${String(29 - (index % 20)).padStart(2, '0')}T12:00:00`),
    );

    expect(featuredForDate(animals, FEATURED_EPOCH).map((item) => item.id)).toEqual(
      featuredForDate(animals, FEATURED_EPOCH).map((item) => item.id),
    );
  });

  it('uses newest eligible animals first and keeps midweek additions out of that week', () => {
    const animals = Array.from({ length: 30 }, (_, index) =>
      animal(index + 1, `2026-11-${String(29 - (index % 20)).padStart(2, '0')}T12:00:00`),
    );
    const monday = featuredForDate(animals, '2026-11-30').map((item) => item.id);
    const withMidweek = [...animals, animal(99, '2026-12-02T10:00:00')];

    expect(monday).toEqual([1, 21, 2, 22, 23]);
    expect(featuredForDate(withMidweek, '2026-12-02').map((item) => item.id)).toEqual(
      featuredForDate(animals, '2026-12-02').map((item) => item.id),
    );
  });

  it('does not repeat an animal during a seven-day cycle when the pool supports it', () => {
    const animals = Array.from({ length: 35 }, (_, index) =>
      animal(index + 1, `2026-11-${String(29 - (index % 20)).padStart(2, '0')}T12:00:00`),
    );
    const selections = Array.from({ length: 7 }, (_, day) =>
      featuredForDate(animals, dateFor(day)),
    );
    const ids = selections.flat().map((item) => item.id);

    expect(ids).toHaveLength(35);
    expect(new Set(ids).size).toBe(35);
  });

  it('excludes pending and rejected animals', () => {
    const animals = [
      ...Array.from({ length: 3 }, (_, index) => animal(index + 1, '2026-11-20T12:00:00')),
      animal(4, '2026-11-21T12:00:00', 'pending'),
      animal(5, '2026-11-22T12:00:00', 'rejected'),
    ];

    expect(featuredForDate(animals, FEATURED_EPOCH).map((item) => item.id)).not.toContain(4);
    expect(featuredForDate(animals, FEATURED_EPOCH).map((item) => item.id)).not.toContain(5);
  });

  it.each([0, 1, 2, 5])(
    'handles a small catalog of %i animals without daily duplicates',
    (count) => {
      const animals = Array.from({ length: count }, (_, index) =>
        animal(index + 1, '2026-11-20T12:00:00'),
      );

      const selected = featuredForDate(animals, '2026-12-03');
      expect(selected.length).toBeLessThanOrEqual(5);
      expect(new Set(selected.map((item) => item.id)).size).toBe(selected.length);
    },
  );

  it('completes a full cycle before reusing an animal', () => {
    const animals = Array.from({ length: 35 }, (_, index) =>
      animal(index + 1, `2026-11-${String(29 - (index % 20)).padStart(2, '0')}T12:00:00`),
    );
    const firstCycle = Array.from({ length: 7 }, (_, day) =>
      featuredForDate(animals, dateFor(day)).map((item) => item.id),
    ).flat();
    const nextWeek = featuredForDate(animals, '2026-12-07').map((item) => item.id);

    expect(new Set(firstCycle).size).toBe(35);
    expect(nextWeek.every((id) => firstCycle.includes(id))).toBe(true);
  });

  it('clamps dates before the epoch to the epoch week', () => {
    const animals = Array.from({ length: 5 }, (_, index) =>
      animal(index + 1, '2026-11-20T12:00:00'),
    );

    expect(featuredForDate(animals, '2026-11-01').map((item) => item.id)).toEqual(
      featuredForDate(animals, FEATURED_EPOCH).map((item) => item.id),
    );
  });

  it('falls back to the full public catalog when too few animals existed before the week', () => {
    const animals = [
      ...Array.from({ length: 6 }, (_, index) =>
        animal(index + 1, '2026-11-30T12:00:00'),
      ),
      animal(7, '2026-12-01T12:00:00', 'pending'),
      animal(8, '2026-12-01T13:00:00', 'rejected'),
    ];

    expect(featuredForDate(animals, FEATURED_EPOCH).map((item) => item.id)).toEqual([
      1, 2, 3, 4, 5,
    ]);
  });

  it('includes animals created during the week when the eligible pool is smaller than a day', () => {
    const animals = [
      animal(1, '2026-11-20T12:00:00'),
      animal(2, '2026-11-21T12:00:00'),
      animal(3, '2026-11-30T08:00:00'),
      animal(4, '2026-11-30T09:00:00'),
      animal(5, '2026-11-30T10:00:00'),
      animal(6, '2026-11-30T11:00:00'),
    ];

    expect(featuredForDate(animals, FEATURED_EPOCH).map((item) => item.id)).toEqual([
      6, 5, 4, 3, 2,
    ]);
  });

  it('reuses a mid-size catalog on the next week after every animal has been shown', () => {
    const animals = [
      ...Array.from({ length: 8 }, (_, index) =>
        animal(index + 1, `2026-11-${String(20 + index).padStart(2, '0')}T12:00:00`),
      ),
      animal(9, '2026-11-28T12:00:00', 'pending'),
      animal(10, '2026-11-29T12:00:00', 'rejected'),
    ];

    expect(featuredForDate(animals, FEATURED_EPOCH).map((item) => item.id)).toEqual([
      8, 7, 6, 5, 4,
    ]);
    expect(featuredForDate(animals, '2026-12-07').map((item) => item.id)).toEqual([
      8, 7, 6, 5, 4,
    ]);
  });

  it.each(['tomorrow', '2026-13-01', '2026-02-31', '2026-11-30T00:00:00'])(
    'returns no featured animals for the invalid date key %s',
    (dateKey) => {
      const animals = Array.from({ length: 5 }, (_, index) =>
        animal(index + 1, '2026-11-20T12:00:00'),
      );

      expect(featuredForDate(animals, dateKey)).toEqual([]);
    },
  );
});
