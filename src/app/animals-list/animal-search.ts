import { Animal } from '../animal-model/animal.model';
import { displayLabel } from '../shared/display-labels';

export type SearchableAnimal = Pick<
  Animal,
  'commonName' | 'scientificName' | 'habitatTypes' | 'rangeRegion' | 'profile'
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
  const contains = (value: string | null | undefined) => normalizeText(value).includes(needle);
  const habitatMatch = (animal.habitatTypes ?? []).some((habitat) =>
    contains(displayLabel('habitat', habitat)),
  );
  const match: SearchMatch = {
    name: contains(animal.commonName) || contains(animal.scientificName),
    habitat: habitatMatch,
    range: contains(animal.rangeRegion),
    description: contains(animal.profile),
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
