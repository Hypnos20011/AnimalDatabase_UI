import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Animal, IucnCitation, NewAnimal } from '../animal-model/animal.model';
import { AnimalImage } from '../animal-model/animal-image.model';
import { WikipediaImport } from '../animal-model/wikipedia-import.model';
import type {
  AiTextDraft,
  AiTextDraftRequest,
} from '../animal-model/ai-text-draft.model';
import { environment } from '../../environments/environment';

export interface ImageCreditLookup {
  url: string;
  attribution: string | null;
  sourcePageUrl: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  licenseId?: string | null;
  openverseId?: string | null;
  width?: number | null;
  height?: number | null;
  usedOnAnimal?: { id: number; commonName: string } | null;
}

@Injectable({ providedIn: 'root' })
export class AnimalService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/animals`;
  private reviewUrl = `${environment.apiUrl}/admin/review/animals`;

  getAll(): Observable<Animal[]> {
    return this.http.get<Animal[]>(this.apiUrl);
  }

  getById(id: number): Observable<Animal> {
    return this.http.get<Animal>(`${this.apiUrl}/${id}`);
  }

  getIucnCitation(): Observable<IucnCitation> {
    return this.http.get<IucnCitation>(`${environment.apiUrl}/iucn/citation`);
  }

  getImages(animalId: number): Observable<AnimalImage[]> {
    return this.http.get<AnimalImage[]>(`${this.apiUrl}/${animalId}/images`);
  }

  create(animal: NewAnimal): Observable<Animal> {
    return this.http.post<Animal>(this.apiUrl, animal);
  }

  update(id: number, animal: NewAnimal): Observable<Animal> {
    return this.http.put<Animal>(`${this.apiUrl}/${id}`, animal);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  pendingReview(): Observable<Animal[]> {
    return this.http.get<Animal[]>(this.reviewUrl);
  }

  approve(id: number): Observable<void> {
    return this.http.post<void>(`${this.reviewUrl}/${id}/approve`, null);
  }

  reject(id: number, note: string): Observable<void> {
    const trimmed = note.trim();
    return this.http.post<void>(
      `${this.reviewUrl}/${id}/reject`,
      trimmed ? { note: trimmed } : null,
    );
  }

  importFromWikipedia(query: string): Observable<WikipediaImport> {
    return this.http.get<WikipediaImport>(`${environment.apiUrl}/wikipedia/import`, {
      params: { q: query },
    });
  }

  draftTexts(request: AiTextDraftRequest): Observable<AiTextDraft> {
    return this.http.post<AiTextDraft>(`${environment.apiUrl}/ai/text-draft`, request);
  }

  lookupImagesCredit(url: string): Observable<ImageCreditLookup> {
    return this.http.get<ImageCreditLookup>(`${environment.apiUrl}/images/lookup`, {
      params: { url },
    });
  }
}
