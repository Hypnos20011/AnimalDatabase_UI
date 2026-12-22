import { Animal } from '../animal-model/animal.model';
import { displayLabel } from '../shared/display-labels';
import { rangeAreaLabel } from '../shared/range-areas';

export type SearchableAnimal = Pick<
  Animal,
  | 'commonName'
  | 'scientificName'
  | 'family'
  | 'habitatTypes'
  | 'rangeRegion'
  | 'rangeAreas'
  | 'profile'
>;

export interface SearchMatch {
  name: boolean;
  habitat: boolean;
  range: boolean;
  description: boolean;
}

export function normalizeText(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function matchAnimal(animal: SearchableAnimal, query: string): SearchMatch | null {
  const needle = normalizeText(query);
  if (!needle) return null;
  const nameMatch =
    fieldMatches(animal.commonName, needle) ||
    fieldMatches(animal.scientificName, needle) ||
    fieldMatches(animal.family, needle);
  const habitatMatch = (animal.habitatTypes ?? []).some((habitat) =>
    fieldMatches(displayLabel('habitat', habitat), needle, false),
  );
  const rangeMatch =
    fieldMatches(animal.rangeRegion, needle, false) ||
    (animal.rangeAreas ?? []).some(
      (area) =>
        fieldMatches(area, needle, false) || fieldMatches(rangeAreaLabel(area), needle, false),
    );
  const match: SearchMatch = {
    name: nameMatch,
    habitat: habitatMatch,
    range: rangeMatch,
    description: fieldMatches(animal.profile, needle, false),
  };
  return match.name || match.habitat || match.range || match.description ? match : null;
}

export function suggestAnimals<T extends SearchableAnimal>(
  animals: readonly T[],
  query: string,
  limit = 8,
): T[] {
  if (normalizeText(query).length < 2) return [];
  return animals.filter((animal) => matchAnimal(animal, query)?.name).slice(0, limit);
}

export function matchRank(match: SearchMatch | null | undefined): number {
  if (!match || match.name) return 0;
  if (match.habitat) return 1;
  if (match.range) return 2;
  return 3;
}

export function matchHint(match: SearchMatch | null | undefined): string | null {
  if (!match || match.name) return null;
  if (match.habitat && match.range) return 'Matches habitat and range';
  if (match.habitat) return 'Matches habitat';
  if (match.range) return 'Matches range';
  return null;
}

function fieldMatches(
  value: string | null | undefined,
  needle: string,
  allowFuzzy = true,
): boolean {
  const haystack = normalizeText(value);
  if (!haystack) return false;
  if (haystack.includes(needle)) return true;
  return allowFuzzy && fuzzyMatches(haystack, needle);
}

function fuzzyMatches(haystack: string, needle: string): boolean {
  if (needle.length < 4) return false;
  const maxDistance = needle.length >= 7 ? 2 : 1;
  if (withinDistance(haystack, needle, maxDistance)) return true;
  return haystack.split(' ').some((token) => withinDistance(token, needle, maxDistance));
}

function withinDistance(left: string, right: string, maxDistance: number): boolean {
  if (!left || Math.abs(left.length - right.length) > maxDistance) return false;
  return damerauLevenshtein(left, right) <= maxDistance;
}

function damerauLevenshtein(left: string, right: string): number {
  const rows = left.length + 1;
  const cols = right.length + 1;
  const matrix = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) matrix[i][0] = i;
  for (let j = 0; j < cols; j++) matrix[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        matrix[i][j] = Math.min(matrix[i][j], matrix[i - 2][j - 2] + 1);
      }
    }
  }
  return matrix[left.length][right.length];
}
