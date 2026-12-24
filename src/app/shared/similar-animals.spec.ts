import { Animal } from '../animal-model/animal.model';
import { similarAnimals } from './similar-animals';

const animal = (id: number, commonName: string, values: Partial<Animal> = {}): Animal =>
  ({
    id,
    commonName,
    taxonomicClass: null,
    family: null,
    habitatTypes: [],
    status: 'approved',
    ...values,
  }) as Animal;

describe('similarAnimals', () => {
  const current = animal(1, 'Current', {
    taxonomicClass: 'mammal',
    family: 'Felidae',
    habitatTypes: ['forest', 'grassland'],
  });

  it('scores class, shared habitats and family and excludes candidates below the threshold', () => {
    const sameClass = animal(2, 'Class match', { taxonomicClass: 'mammal' });
    const sharedHabitat = animal(3, 'Habitat match', {
      taxonomicClass: 'mammal',
      habitatTypes: ['forest'],
    });
    const sameFamily = animal(4, 'Family only', { family: 'Felidae' });
    const unrelated = animal(5, 'Unrelated', { taxonomicClass: 'bird' });

    expect(
      similarAnimals(current, [current, sameClass, sharedHabitat, sameFamily, unrelated]),
    ).toEqual([sharedHabitat, sameClass]);
  });

  it('sorts by score, shared habitat count, and English name before applying the limit', () => {
    const twoHabitats = animal(2, 'Zulu', { habitatTypes: ['forest', 'grassland'] });
    const classAndFamily = animal(3, 'Beta', { taxonomicClass: 'mammal', family: 'Felidae' });
    const oneHabitat = animal(4, 'Alpha', { habitatTypes: ['forest'], family: 'Felidae' });
    const oneHabitatOther = animal(5, 'Gamma', { habitatTypes: ['grassland'] });

    expect(
      similarAnimals(current, [oneHabitatOther, classAndFamily, twoHabitats, oneHabitat], 3),
    ).toEqual([classAndFamily, twoHabitats, oneHabitat]);
  });

  it('uses the English common name to break score and habitat ties', () => {
    const zulu = animal(2, 'Zulu', { taxonomicClass: 'mammal' });
    const alpha = animal(3, 'Alpha', { taxonomicClass: 'mammal' });

    expect(similarAnimals(current, [zulu, alpha])).toEqual([alpha, zulu]);
  });

  it('excludes non-public animals and supports empty habitat arrays', () => {
    const pending = animal(2, 'Pending', { taxonomicClass: 'mammal', status: 'pending' });
    const rejected = animal(3, 'Rejected', { taxonomicClass: 'mammal', status: 'rejected' });
    const classMatch = animal(4, 'Class match', { taxonomicClass: 'mammal', habitatTypes: [] });

    expect(similarAnimals(current, [pending, rejected, classMatch])).toEqual([classMatch]);
  });

  it('matches shared habitats after trimming and lowercasing', () => {
    const spaced = animal(1, 'Current', { habitatTypes: [' Forest ', ' Grassland '] });
    const match = animal(2, 'Normalized match', { habitatTypes: ['forest', 'grassland'] });
    const unrelated = animal(3, 'Unrelated', { habitatTypes: ['desert'] });

    expect(similarAnimals(spaced, [match, unrelated])).toEqual([match]);
  });

  it('excludes the current animal and respects zero and default limits', () => {
    const candidates = Array.from({ length: 10 }, (_, index) =>
      animal(index + 2, `Animal ${index}`, { taxonomicClass: 'mammal' }),
    );

    expect(similarAnimals(current, [current])).toEqual([]);
    expect(similarAnimals(current, candidates)).toHaveLength(8);
    expect(similarAnimals(current, candidates, 0)).toEqual([]);
  });
});
