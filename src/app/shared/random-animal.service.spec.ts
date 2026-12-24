import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { RandomAnimalService, pickRandom } from './random-animal.service';
import { AnimalService } from './animal.service';
import { AnimalListState } from '../animals-list/animal-list-state';
import { Animal } from '../animal-model/animal.model';
import { AdminKeyService } from '../admin/admin-key.service';

describe('pickRandom', () => {
  it('returns null for an empty pool', () => {
    expect(pickRandom([])).toBeNull();
  });

  it('maps the random number onto the pool', () => {
    expect(pickRandom([3, 5, 8], () => 0)).toBe(3);
    expect(pickRandom([3, 5, 8], () => 0.5)).toBe(5);
    expect(pickRandom([3, 5, 8], () => 0.9999)).toBe(8);
  });
});

describe('RandomAnimalService', () => {
  function setup(all: Partial<Animal>[]) {
    const getAll = vi.fn(() => of(all as Animal[]));
    const key = signal<string | null>(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll } },
        { provide: AdminKeyService, useValue: { key } },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    return { service: TestBed.inject(RandomAnimalService), getAll, navigate, key };
  }

  it('picks from the pool the list page shares', () => {
    const { service, getAll, navigate } = setup([]);
    TestBed.inject(AnimalListState).randomPool.set([7]);

    service.open();

    expect(navigate).toHaveBeenCalledWith(['/animals', 7]);
    expect(getAll).not.toHaveBeenCalled();
  });

  it('loads all animals when the list page has not shared a pool yet', () => {
    const { service, getAll, navigate } = setup([{ id: 12 }]);

    service.open();

    expect(getAll).toHaveBeenCalledTimes(1);
    expect(getAll).toHaveBeenCalledWith();
    expect(navigate).toHaveBeenCalledWith(['/animals', 12]);
  });

  it('does nothing when there are no animals', () => {
    const { service, navigate } = setup([]);

    service.open();

    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not navigate when the fallback catalog request fails', () => {
    const getAll = vi.fn(() => throwError(() => new Error('offline')));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll } },
        { provide: AdminKeyService, useValue: { key: signal<string | null>(null) } },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    TestBed.inject(RandomAnimalService).open();

    expect(getAll).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('only picks public animals from the fallback response', () => {
    const { service, navigate } = setup([
      { id: 1, status: 'pending' },
      { id: 2, status: 'rejected' },
      { id: 3, status: 'approved' },
    ]);

    service.open();

    expect(navigate).toHaveBeenCalledWith(['/animals', 3]);
  });

  it('clears the shared pool when the key changes', () => {
    const { key } = setup([]);
    TestBed.tick();
    const state = TestBed.inject(AnimalListState);
    state.randomPool.set([3]);

    key.set('test-key');
    TestBed.tick();

    expect(state.randomPool()).toEqual([]);
  });
});
