import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from './animal.service';
import { AnimalCatalogService } from './animal-catalog.service';

describe('AnimalCatalogService', () => {
  const publicAnimal = { id: 1, status: 'approved' } as unknown as Animal;
  const pendingAnimal = { id: 2, status: 'pending' } as unknown as Animal;
  const rejectedAnimal = { id: 3, status: 'rejected' } as unknown as Animal;

  function setup(getAll: () => Observable<Animal[]>) {
    TestBed.configureTestingModule({
      providers: [AnimalCatalogService, { provide: AnimalService, useValue: { getAll } }],
    });
    return TestBed.inject(AnimalCatalogService);
  }

  it('shares one public-animal request and filters non-public entries', () => {
    const getAll = vi.fn(() => of([publicAnimal, pendingAnimal, rejectedAnimal]));
    const catalog = setup(getAll);
    let first: Animal[] = [];
    let second: Animal[] = [];
    let third: Animal[] = [];

    catalog.publicAnimals().subscribe((animals) => (first = animals));
    catalog.publicAnimals().subscribe((animals) => (second = animals));
    catalog.publicAnimals().subscribe((animals) => (third = animals));

    expect(first).toEqual([publicAnimal]);
    expect(second).toEqual([publicAnimal]);
    expect(third).toEqual([publicAnimal]);
    expect(getAll).toHaveBeenCalledOnce();
  });

  it('evicts a failed request so the next call retries', () => {
    const getAll = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValueOnce(of([publicAnimal]));
    const catalog = setup(getAll);
    let loaded: Animal[] = [];

    catalog.publicAnimals().subscribe({ error: () => {} });
    catalog.publicAnimals().subscribe((animals) => (loaded = animals));

    expect(loaded).toEqual([publicAnimal]);
    expect(getAll).toHaveBeenCalledTimes(2);
  });

  it('invalidates cached responses', () => {
    const getAll = vi.fn(() => of([publicAnimal]));
    const catalog = setup(getAll);

    catalog.publicAnimals().subscribe();
    catalog.invalidate();
    catalog.publicAnimals().subscribe();

    expect(getAll).toHaveBeenCalledTimes(2);
  });

  it('keeps a newer cache when an older request fails after invalidation', () => {
    const first = new Subject<Animal[]>();
    const second = new Subject<Animal[]>();
    const getAll = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
    const catalog = setup(getAll);
    let loaded: Animal[] = [];

    catalog.publicAnimals().subscribe({ error: () => {} });
    catalog.invalidate();
    catalog.publicAnimals().subscribe((animals) => (loaded = animals));
    first.error(new Error('offline'));
    second.next([publicAnimal]);
    catalog.publicAnimals().subscribe();

    expect(loaded).toEqual([publicAnimal]);
    expect(getAll).toHaveBeenCalledTimes(2);
  });

  it('keeps a newer cache when an older request succeeds after invalidation', () => {
    const first = new Subject<Animal[]>();
    const second = new Subject<Animal[]>();
    const staleAnimal = { id: 99, status: 'approved' } as unknown as Animal;
    const getAll = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
    const catalog = setup(getAll);
    let stale: Animal[] = [];
    let loaded: Animal[] = [];

    catalog.publicAnimals().subscribe((animals) => (stale = animals));
    catalog.invalidate();
    catalog.publicAnimals().subscribe((animals) => (loaded = animals));
    first.next([staleAnimal]);
    second.next([publicAnimal]);
    catalog.publicAnimals().subscribe();

    expect(stale).toEqual([staleAnimal]);
    expect(loaded).toEqual([publicAnimal]);
    expect(getAll).toHaveBeenCalledTimes(2);
  });
});
