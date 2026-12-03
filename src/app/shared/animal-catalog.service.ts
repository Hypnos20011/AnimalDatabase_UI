import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, shareReplay, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from './animal.service';
import { isPublicAnimal } from './animal-status';
import { Language } from './i18n/languages';

@Injectable({ providedIn: 'root' })
export class AnimalCatalogService {
  private readonly animals = inject(AnimalService);
  private readonly cache = new Map<Language, Observable<Animal[]>>();

  publicAnimals(language: Language): Observable<Animal[]> {
    const cached = this.cache.get(language);
    if (cached) return cached;

    let request: Observable<Animal[]>;
    request = this.animals.getAll(language).pipe(
      map((animals) => animals.filter(isPublicAnimal)),
      catchError((error: unknown) => {
        if (this.cache.get(language) === request) this.cache.delete(language);
        return throwError(() => error);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.cache.set(language, request);
    return request;
  }

  invalidate(): void {
    this.cache.clear();
  }
}
