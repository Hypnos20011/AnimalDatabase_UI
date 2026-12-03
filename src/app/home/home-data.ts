import { Animal } from '../animal-model/animal.model';
import { TopSearch } from '../animal-model/top-search.model';
import { iucnCode, iucnRank } from '../shared/iucn';
import { isPublicAnimal } from '../shared/animal-status';
import { AnimalCardAnimal } from '../shared/animal-card/animal-card';

const AT_RISK_STATUSES = new Set([
  'extinct in the wild',
  'critically endangered',
  'endangered',
  'vulnerable',
]);

export interface HomeCount {
  value: string;
  count: number;
}

export interface TopSearchCard {
  animal: AnimalCardAnimal;
  searchCount: number;
  rank: number;
}

export function mostAtRisk(animals: readonly Animal[], language: string): Animal[] {
  return animals
    .filter(
      (animal) => isPublicAnimal(animal) && AT_RISK_STATUSES.has(normalize(animal.iucnStatus)),
    )
    .sort(
      (left, right) =>
        iucnRank(normalize(right.iucnStatus)) - iucnRank(normalize(left.iucnStatus)) ||
        compareNames(left, right, language),
    );
}

export function tiniestAnimals(animals: readonly Animal[], language: string): Animal[] {
  return animals
    .filter(
      (animal) =>
        isPublicAnimal(animal) && Number.isFinite(animal.lengthMmMax ?? animal.lengthMmMin),
    )
    .sort(
      (left, right) =>
        (left.lengthMmMax ?? left.lengthMmMin)! - (right.lengthMmMax ?? right.lengthMmMin)! ||
        compareNames(left, right, language),
    );
}

export function longestLivedAnimals(animals: readonly Animal[], language: string): Animal[] {
  return animals
    .filter(
      (animal) =>
        isPublicAnimal(animal) && (animal.lifespanMonthsMax ?? animal.lifespanMonthsMin ?? 0) >= 12,
    )
    .sort(
      (left, right) =>
        (right.lifespanMonthsMax ?? right.lifespanMonthsMin)! -
          (left.lifespanMonthsMax ?? left.lifespanMonthsMin)! ||
        compareNames(left, right, language),
    );
}

export function classCounts(animals: readonly Animal[], language: string): HomeCount[] {
  const counts = countValues(animals, (animal) => {
    const value = animal.taxonomicClass?.trim();
    return value ? [value] : [];
  });
  return counts.sort((left, right) => left.value.localeCompare(right.value, language));
}

export function habitatCounts(animals: readonly Animal[], language: string): HomeCount[] {
  const counts = countValues(animals, (animal) => [...new Set(animal.habitatTypes ?? [])]);
  return counts.sort((left, right) => left.value.localeCompare(right.value, language));
}

export function mapTopSearchCards(
  searches: readonly TopSearch[],
  catalog: readonly Animal[],
): TopSearchCard[] {
  const byId = new Map(catalog.filter(isPublicAnimal).map((animal) => [animal.id, animal]));
  const seen = new Set<number>();
  const cards: TopSearchCard[] = [];
  for (const search of searches) {
    const animal = byId.get(search.animalId);
    if (!animal || seen.has(search.animalId)) continue;
    seen.add(search.animalId);
    cards.push({
      animal: {
        id: animal.id,
        commonName: animal.commonName?.trim() || search.commonName,
        thumbnailUrl: animal.thumbnailUrl || search.thumbnailUrl,
      },
      searchCount: search.searchCount,
      rank: cards.length + 1,
    });
  }
  return cards;
}

export function riskBadge(animal: Animal): string {
  return iucnCode(animal.iucnStatus);
}

function countValues(
  animals: readonly Animal[],
  getValues: (animal: Animal) => string[],
): HomeCount[] {
  const counts = new Map<string, number>();
  animals.filter(isPublicAnimal).forEach((animal) => {
    getValues(animal).forEach((value) => {
      const key = value.trim();
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    });
  });
  return [...counts].map(([value, count]) => ({ value, count }));
}

function compareNames(left: Animal, right: Animal, language: string): number {
  return left.commonName.localeCompare(right.commonName, language) || left.id - right.id;
}

function normalize(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? '';
}
