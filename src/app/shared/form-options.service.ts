import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of, shareReplay } from 'rxjs';
import { environment } from '../../environments/environment';

export interface FormOptions {
  licenses: FormLicense[];
  rangeAreas: FormRangeArea[];
  habitatTypes: string[];
  maxImages?: number;
  maxHabitatTypes: number;
  maxRangeAreas: number;
}

export interface FormLicense {
  id: string;
  name: string;
  url: string | null;
}

export interface FormRangeArea {
  id: string;
  name: string;
  kind: 'worldwide' | 'continent' | 'region' | 'ocean';
}

@Injectable({ providedIn: 'root' })
export class FormOptionsService {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly request$: Observable<FormOptions | null> = this.http
    ? this.http.get<FormOptions>(`${environment.apiUrl}/form-options`)
    : of(null);
  private readonly options$ = this.request$.pipe(shareReplay({ bufferSize: 1, refCount: false }));

  get(): Observable<FormOptions | null> {
    return this.options$;
  }

  getEndemicPlaces(): Observable<string[]> {
    return this.http
      ? this.http.get<string[]>(`${environment.apiUrl}/form-options/endemic-places`)
      : of([]);
  }

  get isConfigured(): boolean {
    return this.http !== null;
  }
}
