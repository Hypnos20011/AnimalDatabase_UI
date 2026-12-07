import { Animal } from '../animal-model/animal.model';
import { isPublicAnimal } from './animal-status';

export function similarAnimals(current: Animal, catalog: Animal[], limit = 6): Animal[] {
  const habitats = new Set((current.habitatTypes ?? []).map(normalize));
  return catalog
    .filter((candidate) => candidate.id !== current.id && isPublicAnimal(candidate))
    .map((candidate) => {
      const sharedHabitats = new Set(
        (candidate.habitatTypes ?? []).map(normalize).filter((type) => habitats.has(type)),
      ).size;
      const sameClass =
        !!current.taxonomicClass && candidate.taxonomicClass === current.taxonomicClass;
      const sameFamily = !!current.family && candidate.family === current.family;
      return {
        animal: candidate,
        score: (sameClass ? 2 : 0) + sharedHabitats + (sameFamily ? 1 : 0),
        sharedHabitats,
      };
    })
    .filter((candidate) => candidate.score >= 2)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.sharedHabitats - a.sharedHabitats ||
        a.animal.commonName.localeCompare(b.animal.commonName, 'en'),
    )
    .slice(0, Math.max(0, limit))
    .map(({ animal }) => animal);
}

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase('en');
}
