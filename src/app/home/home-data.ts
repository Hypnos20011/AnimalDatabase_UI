import { Animal } from '../animal-model/animal.model';
import { TopSearch } from '../animal-model/top-search.model';
import { iucnCode } from '../shared/iucn';
import { isPublicAnimal } from '../shared/animal-status';
import { AnimalCardAnimal } from '../shared/animal-card/animal-card';

export { longestLivedAnimals, mostAtRisk, tiniestAnimals } from './themes';

export interface HomeCount {
  value: string;
  count: number;
}

export interface TopSearchCard {
  animal: AnimalCardAnimal;
  searchCount: number;
  rank: number;
}

export function classCounts(animals: readonly Animal[]): HomeCount[] {
  const counts = countValues(animals, (animal) => {
    const value = animal.taxonomicClass?.trim();
    return value ? [value] : [];
  });
  return counts.sort((left, right) => left.value.localeCompare(right.value, 'en'));
}

export function habitatCounts(animals: readonly Animal[]): HomeCount[] {
  const counts = countValues(animals, (animal) => [...new Set(animal.habitatTypes ?? [])]);
  return counts.sort((left, right) => left.value.localeCompare(right.value, 'en'));
}

export function rangeAreaCounts(animals: readonly Animal[]): HomeCount[] {
  const counts = countValues(animals, (animal) => [
    ...new Set((animal.rangeAreas ?? []).map((area) => area.trim().toLowerCase()).filter(Boolean)),
  ]);
  return counts.sort((left, right) => left.value.localeCompare(right.value, 'en'));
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
        thumbnail: animal.thumbnail ?? search.thumbnail,
        thumbnailFocusX: animal.thumbnailFocusX,
        thumbnailFocusY: animal.thumbnailFocusY,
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
