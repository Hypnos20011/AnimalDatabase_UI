import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdminKeyService } from './admin-key.service';
import { isRateLimited, rateLimitMessage } from '../shared/rate-limit';
import { AdminDashboard } from './admin-dashboard';
import { ProtectedSection, SectionAccessCookieService } from './section-access-cookie.service';

@Component({
  selector: 'app-admin-unlock',
  imports: [FormsModule, RouterLink, AdminDashboard],
  templateUrl: './admin-unlock.html',
  styleUrl: './admin-unlock.css',
})
export class AdminUnlock {
  returnUrl = input<string>();
  key = signal('');
  checking = signal(false);
  error = signal('');
  protected admin = inject(AdminKeyService);
  protected openingSection = signal<string | null>(null);
  private router = inject(Router);
  protected readonly sectionCookies = inject(SectionAccessCookieService);
  private attemptedSectionReturn = false;

  constructor() {
    effect(() => {
      if (this.admin.role() !== 'admin') return;
      const returnUrl = this.safeReturnUrl();
      const section = this.sectionForPath(returnUrl);
      if (!section) return;
      this.openSection(section, returnUrl);
    });
  }

  unlock(): void {
    const key = this.key().trim();
    if (!key || this.checking()) return;
    this.checking.set(true);
    this.error.set('');
    this.admin.verify(key).subscribe({
      next: (valid) => {
        this.checking.set(false);
        if (!valid) {
          this.error.set("That key doesn't match. Check it and try again.");
          return;
        }
        this.admin.set(key, valid);
        this.key.set('');
        const returnUrl = this.safeReturnUrl();
        const section = valid === 'admin' ? this.sectionForPath(returnUrl) : null;
        if (section) this.openSection(section, returnUrl);
        else this.router.navigateByUrl(returnUrl);
      },
      error: (err: unknown) => {
        this.checking.set(false);
        this.error.set(
          isRateLimited(err)
            ? rateLimitMessage(err, 'attempts')
            : "Couldn't reach the server to check the key. Try again in a moment.",
        );
      },
    });
  }

  private safeReturnUrl(): string {
    const url = this.returnUrl();
    if (
      !url ||
      !url.startsWith('/') ||
      url.startsWith('//') ||
      url.startsWith('/\\') ||
      url.includes('\\') ||
      url.startsWith('/admin')
    )
      return '/';
    return url;
  }

  private sectionForPath(url: string): ProtectedSection | null {
    if (/^\/extinct(?:\/|[?#]|$)/.test(url)) return 'extinct';
    if (/^\/game(?:\/|[?#]|$)/.test(url)) return 'game';
    return null;
  }

  private openSection(section: ProtectedSection, returnUrl: string): void {
    if (this.attemptedSectionReturn) return;
    this.attemptedSectionReturn = true;
    this.openingSection.set(section === 'extinct' ? 'extinct animals' : 'Expeditions');
    this.sectionCookies.open(section, returnUrl);
  }
}
