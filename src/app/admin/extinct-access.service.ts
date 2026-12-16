import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { AdminKeyService } from './admin-key.service';

interface ExtinctAccess {
  adminOnly: boolean;
  allowed: boolean;
}

@Injectable({ providedIn: 'root' })
export class ExtinctAccessService {
  private readonly http = inject(HttpClient);
  private readonly admin = inject(AdminKeyService);
  private readonly initialCheckComplete = signal(false);
  readonly access = signal<ExtinctAccess | null>(null);
  readonly allowed = computed(
    () => this.admin.role() === 'admin' || this.access()?.allowed === true,
  );

  constructor() {
    this.admin.waitForInitialCheck().subscribe(() => this.initialCheckComplete.set(true));

    effect((onCleanup) => {
      this.admin.role();
      if (!this.initialCheckComplete()) return;

      this.access.set(null);
      const request = this.http
        .get<unknown>(`${environment.apiUrl}/extinct-access`)
        .pipe(catchError(() => of(null)))
        .subscribe((access) => this.access.set(isExtinctAccess(access) ? access : null));
      onCleanup(() => request.unsubscribe());
    });
  }
}

function isExtinctAccess(value: unknown): value is ExtinctAccess {
  if (typeof value !== 'object' || value === null) return false;
  const access = value as Partial<ExtinctAccess>;
  return typeof access.adminOnly === 'boolean' && typeof access.allowed === 'boolean';
}