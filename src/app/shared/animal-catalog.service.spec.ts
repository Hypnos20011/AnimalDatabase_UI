import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from './animal.service';
import { AnimalCatalogService } from './animal-catalog.service';
import { Language } from './i18n/languages';

describe('AnimalCatalogService', () => {
  const publicAnimal = { id: 1, status: 'approved' } as unknown as Animal;
  const pendingAnimal = { id: 2, status: 'pending' } as unknown as Animal;

  function setup(getAll: (language?: Language) => Observable<Animal[]>) {
    TestBed.configureTestingModule({
      providers: [AnimalCatalogService, { provide: AnimalService, useValue: { getAll } }],
    });
    return TestBed.inject(AnimalCatalogService);
  }

  it('caches public animals by language and filters non-public entries', () => {
    const getAll = vi.fn(() => of([publicAnimal, pendingAnimal]));
    const catalog = setup(getAll);
    let first: Animal[] = [];
    let second: Animal[] = [];
    let german: Animal[] = [];

    catalog.publicAnimals('en').subscribe((animals) => (first = animals));
    catalog.publicAnimals('en').subscribe((animals) => (second = animals));
    catalog.publicAnimals('de').subscribe((animals) => (german = animals));

    expect(first).toEqual([publicAnimal]);
    expect(second).toEqual([publicAnimal]);
    expect(german).toEqual([publicAnimal]);
    expect(getAll).toHaveBeenCalledTimes(2);
    expect(getAll).toHaveBeenNthCalledWith(1, 'en');
    expect(getAll).toHaveBeenNthCalledWith(2, 'de');
  });

  it('evicts a failed request so the next call retries', () => {
    const getAll = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValueOnce(of([publicAnimal]));
    const catalog = setup(getAll);
    let loaded: Animal[] = [];

    catalog.publicAnimals('en').subscribe({ error: () => {} });
    catalog.publicAnimals('en').subscribe((animals) => (loaded = animals));

    expect(loaded).toEqual([publicAnimal]);
    expect(getAll).toHaveBeenCalledTimes(2);
  });

  it('invalidates cached responses', () => {
    const getAll = vi.fn(() => of([publicAnimal]));
    const catalog = setup(getAll);

    catalog.publicAnimals('en').subscribe();
    catalog.invalidate();
    catalog.publicAnimals('en').subscribe();

    expect(getAll).toHaveBeenCalledTimes(2);
  });
});
