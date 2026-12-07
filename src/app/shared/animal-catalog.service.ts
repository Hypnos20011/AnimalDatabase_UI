import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, shareReplay, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from './animal.service';
import { isPublicAnimal } from './animal-status';

@Injectable({ providedIn: 'root' })
export class AnimalCatalogService {
  private readonly animals = inject(AnimalService);
  private cache?: Observable<Animal[]>;

  publicAnimals(): Observable<Animal[]> {
    const cached = this.cache;
    if (cached) return cached;

    let request: Observable<Animal[]>;
    request = this.animals.getAll().pipe(
      map((animals) => animals.filter(isPublicAnimal)),
      catchError((error: unknown) => {
        if (this.cache === request) this.cache = undefined;
        return throwError(() => error);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.cache = request;
    return request;
  }

  invalidate(): void {
    this.cache = undefined;
  }
}
