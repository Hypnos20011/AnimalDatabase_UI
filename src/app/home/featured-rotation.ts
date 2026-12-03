import { Animal } from '../animal-model/animal.model';
import { isPublicAnimal } from '../shared/animal-status';

export const FEATURED_EPOCH = '2026-11-30';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_SIZE = 7;
const DAILY_FEATURES = 3;
const WEEKLY_TARGET = WEEK_SIZE * DAILY_FEATURES;

export function featuredForDate(animals: readonly Animal[], dateKey: string): Animal[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return [];

  const requestedDate = parseDate(dateKey);
  const epochMonday = parseDate(FEATURED_EPOCH);
  if (requestedDate === null || epochMonday === null) return [];

  const publicAnimals = animals.filter(isPublicAnimal);
  const effectiveDate = Math.max(requestedDate, epochMonday);
  const weekStart = mondayOf(effectiveDate);
  const dayIndex =
    effectiveDate < epochMonday ? 0 : Math.floor((effectiveDate - weekStart) / DAY_MS);
  const shown = new Set<number>();
  let weeklyAnimals: Animal[] = [];

  for (let monday = epochMonday; monday <= weekStart; monday += WEEK_SIZE * DAY_MS) {
    const mondayKey = new Date(monday).toISOString().slice(0, 10);
    let pool = publicAnimals
      .filter((animal) => animal.createdAt.slice(0, 10) < mondayKey)
      .sort(newestFirst);
    if (pool.length < DAILY_FEATURES) pool = [...publicAnimals].sort(newestFirst);

    const target = Math.min(WEEKLY_TARGET, pool.length);
    const selected: Animal[] = [];
    const selectedIds = new Set<number>();
    while (selected.length < target) {
      const next = pool.find((animal) => !shown.has(animal.id) && !selectedIds.has(animal.id));
      if (!next) {
        shown.clear();
        continue;
      }
      selected.push(next);
      selectedIds.add(next.id);
    }
    selected.forEach((animal) => shown.add(animal.id));
    weeklyAnimals = selected;
  }

  if (weeklyAnimals.length === 0) return [];
  const first = dayIndex * DAILY_FEATURES;
  const daily: Animal[] = [];
  for (let offset = 0; offset < Math.min(DAILY_FEATURES, weeklyAnimals.length); offset++) {
    const animal = weeklyAnimals[(first + offset) % weeklyAnimals.length];
    if (animal && !daily.some((entry) => entry.id === animal.id)) daily.push(animal);
  }
  return daily;
}

function parseDate(dateKey: string): number | null {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateKey
    ? null
    : date.getTime();
}

function mondayOf(time: number): number {
  const weekday = new Date(time).getUTCDay();
  const sinceMonday = (weekday + 6) % WEEK_SIZE;
  return time - sinceMonday * DAY_MS;
}

function newestFirst(left: Animal, right: Animal): number {
  return (
    right.createdAt.localeCompare(left.createdAt) || String(left.id).localeCompare(String(right.id))
  );
}
