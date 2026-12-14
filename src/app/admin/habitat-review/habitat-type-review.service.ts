import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface HabitatTypeReviewItem {
  id: number;
  commonName: string;
  scientificName: string | null;
  habitat: string | null;
  currentHabitatTypes: string[];
  suggestedNewTypes: string[];
}

export interface HabitatTypeReviewUpdate {
  id: number;
  habitatTypes: string[];
}

@Injectable({ providedIn: 'root' })
export class HabitatTypeReviewService {
  private readonly http = inject(HttpClient);
  private readonly reviewUrl = `${environment.apiUrl}/admin/habitat-types/review`;

  getReviewItems(): Observable<HabitatTypeReviewItem[]> {
    return this.http.get<HabitatTypeReviewItem[]>(this.reviewUrl);
  }

  addSelectedTypes(id: number, habitatTypes: string[]): Observable<HabitatTypeReviewUpdate> {
    return this.http.post<HabitatTypeReviewUpdate>(`${this.reviewUrl}/${id}`, { habitatTypes });
  }
}
