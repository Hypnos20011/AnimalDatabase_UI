import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, shareReplay, throwError } from 'rxjs';
import { AnimalEvolution } from './animal-evolution.model';

@Injectable({ providedIn: 'root' })
export class AnimalEvolutionService {
  private http = inject(HttpClient);
  private histories$?: Observable<AnimalEvolution[]>;

  getAll(): Observable<AnimalEvolution[]> {
    if (!this.histories$) {
      this.histories$ = this.http.get<AnimalEvolution[]>('/evolution/evolution.json').pipe(
        catchError((error: unknown) => {
          this.histories$ = undefined;
          return throwError(() => error);
        }),
        shareReplay({ bufferSize: 1, refCount: true }),
      );
    }
    return this.histories$;
  }

  getByScientificName(scientificName: string): Observable<AnimalEvolution | null> {
    const name = scientificName.trim().toLowerCase();
    return this.getAll().pipe(
      map(
        (histories) =>
          histories.find((history) => history.scientificName.trim().toLowerCase() === name) ?? null,
      ),
    );
  }
}
