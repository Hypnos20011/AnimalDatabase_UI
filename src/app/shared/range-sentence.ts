import type { Animal } from '../animal-model/animal.model';

export function rangeSentence(animal: Pick<Animal, 'rangeRegion' | 'rangeKind'>): string | null {
  const range = animal.rangeRegion?.trim();
  if (!range) return null;
  if (animal.rangeKind === 'foundIn') return `Found in ${range}`;
  if (animal.rangeKind === 'endemicTo') return `Endemic to ${range}`;
  return range;
}
