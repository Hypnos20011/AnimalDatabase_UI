import { HttpClient } from '@angular/common/http';
import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { EMPTY, Observable, catchError, concatMap, finalize, of, shareReplay } from 'rxjs';
import { environment } from '../../environments/environment';

export type ProtectedSection = 'game' | 'extinct';

export const SECTION_NAVIGATOR = new InjectionToken<(path: string) => void>('SECTION_NAVIGATOR', {
  providedIn: 'root',
  factory: () => (path) => window.location.assign(path),
});

@Injectable({ providedIn: 'root' })
export class SectionAccessCookieService {
  private readonly http = inject(HttpClient);
  private readonly navigate = inject(SECTION_NAVIGATOR);
  private readonly pendingGrants = new Map<ProtectedSection, Observable<void>>();
  readonly error = signal('');

  grant(section: ProtectedSection): Observable<void> {
    const pending = this.pendingGrants.get(section);
    if (pending) return pending;

    const request = this.http
      .post<void>(`${environment.apiUrl}/${section}-access`, null)
      .pipe(
        finalize(() => this.pendingGrants.delete(section)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    this.pendingGrants.set(section, request);
    return request;
  }

  grantQuietly(section: ProtectedSection): void {
    this.grant(section).pipe(catchError(() => EMPTY)).subscribe();
  }

  clear(section: ProtectedSection): void {
    const url = `${environment.apiUrl}/${section}-access`;
    const pending = this.pendingGrants.get(section);
    const request = pending
      ? pending.pipe(
          catchError(() => of(undefined)),
          concatMap(() => this.http.delete<void>(url)),
        )
      : this.http.delete<void>(url);
    request.pipe(catchError(() => EMPTY)).subscribe();
  }

  open(section: ProtectedSection, path: string, openForEveryoneOnFailure = false): void {
    this.error.set('');
    this.grant(section).subscribe({
      next: () => this.navigate(path),
      error: () => {
        if (openForEveryoneOnFailure) this.navigate(path);
        else
          this.error.set(
            section === 'extinct'
              ? 'Could not open the extinct animals section. Try again.'
              : 'Could not open the game section. Try again.',
          );
      },
    });
  }
}