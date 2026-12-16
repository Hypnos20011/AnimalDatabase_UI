import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { AdminKeyService, AdminRoleState } from './admin-key.service';
import { SectionAccessCookieService } from './section-access-cookie.service';

interface GameAccess {
  adminOnly: boolean;
  allowed: boolean;
}

@Injectable({ providedIn: 'root' })
export class GameAccessService {
  private readonly http = inject(HttpClient);
  private readonly admin = inject(AdminKeyService);
  private readonly cookies = inject(SectionAccessCookieService);
  private readonly initialCheckComplete = signal(false);
  private readonly hadInitialKey = this.admin.key() !== null;
  private previousRole: AdminRoleState | null = null;
  readonly access = signal<GameAccess | null>(null);
  readonly visible = computed(
    () =>
      this.admin.role() === 'admin' ||
      (this.access()?.adminOnly === false && this.access()?.allowed === true),
  );

  constructor() {
    this.admin.waitForInitialCheck().subscribe(() => this.initialCheckComplete.set(true));

    effect((onCleanup) => {
      const role = this.admin.role();
      if (!this.initialCheckComplete()) return;

      const previousRole = this.previousRole;
      this.previousRole = role;
      if (role === 'admin' && previousRole !== 'admin') {
        this.cookies.grantQuietly('game');
        this.cookies.grantQuietly('extinct');
      } else if (
        role !== 'admin' &&
        (previousRole === 'admin' || (previousRole === null && this.hadInitialKey))
      ) {
        this.cookies.clear('game');
        this.cookies.clear('extinct');
      }

      this.access.set(null);
      const request = this.http
        .get<unknown>(`${environment.apiUrl}/game-access`)
        .pipe(catchError(() => of(null)))
        .subscribe((access) => this.access.set(isGameAccess(access) ? access : null));
      onCleanup(() => request.unsubscribe());
    });
  }
}

function isGameAccess(value: unknown): value is GameAccess {
  if (typeof value !== 'object' || value === null) return false;
  const access = value as Partial<GameAccess>;
  return typeof access.adminOnly === 'boolean' && typeof access.allowed === 'boolean';
}