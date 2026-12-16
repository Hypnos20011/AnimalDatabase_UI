import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface RangeAreaReviewItem {
  id: number;
  commonName: string;
  scientificName: string | null;
  status: string;
  rangeAreas: string[];
  rangeRegion: string | null;
  rangeKind: string | null;
  endemicTo: string | null;
  mentionsSoutheastAsia?: boolean;
}

export interface RangeAreaReview {
  legacyOceania: RangeAreaReviewItem[];
  asiaReview: RangeAreaReviewItem[];
}

@Injectable({ providedIn: 'root' })
export class RangeAreaReviewService {
  private readonly http = inject(HttpClient);
  private readonly reviewUrl = `${environment.apiUrl}/admin/range-areas`;

  getReview(): Observable<RangeAreaReview> {
    return this.http.get<RangeAreaReview>(this.reviewUrl);
  }
}
