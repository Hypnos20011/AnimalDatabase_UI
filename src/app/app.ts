import { Component, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AddMenu } from './add-menu/add-menu';
import { RandomAnimalService } from './shared/random-animal.service';
import { BackToOriginService } from './shared/back-to-origin.service';
import { AdminKeyService } from './admin/admin-key.service';
import { ExtinctAccessService } from './admin/extinct-access.service';
import { GameAccessService } from './admin/game-access.service';
import {
  ProtectedSection,
  SectionAccessCookieService,
} from './admin/section-access-cookie.service';
import { CompareService } from './compare/compare.service';
import { FavoritesService } from './animals-list/favorites.service';
import { AnimalService } from './shared/animal.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AddMenu],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private random = inject(RandomAnimalService);
  private readonly backToOrigin = inject(BackToOriginService);
  protected admin = inject(AdminKeyService);
  protected extinctAccess = inject(ExtinctAccessService);
  protected gameAccess = inject(GameAccessService);
  protected readonly sectionCookies = inject(SectionAccessCookieService);
  protected compare = inject(CompareService);
  protected favorites = inject(FavoritesService);
  private readonly animalService = inject(AnimalService);
  protected readonly title = signal('Unusual Animals');
  protected readonly copyrightYear = new Date().getFullYear();
  protected readonly iucnCitation = signal<string | null>(null);
  protected readonly iucnCitationError = signal(false);
  protected readonly iucnCitationLoading = signal(false);
  protected readonly mobileMenuOpen = signal(false);
  private readonly mobileMenuToggle = viewChild<ElementRef<HTMLButtonElement>>('mobileMenuToggle');
  private iucnCitationFetched = false;

  skipToContent(event: Event): void {
    event.preventDefault();
    const main = document.getElementById('main-content');
    main?.focus();
    if (typeof main?.scrollIntoView === 'function') main.scrollIntoView({ block: 'start' });
  }

  openRandom(): void {
    this.closeMobileMenu();
    this.random.open();
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  closeMobileMenu(returnFocus = false): void {
    this.mobileMenuOpen.set(false);
    if (returnFocus) this.mobileMenuToggle()?.nativeElement.focus();
  }

  protected openSection(event: MouseEvent, section: ProtectedSection, path: string): void {
    event.preventDefault();
    const access = section === 'game' ? this.gameAccess.access() : this.extinctAccess.access();
    const openForEveryone = access?.adminOnly === false && access.allowed;
    this.sectionCookies.open(section, path, openForEveryone);
  }

  @HostListener('document:keydown', ['$event'])
  protected onKeydown(event: Event): void {
    if (!this.mobileMenuOpen() || !(event instanceof KeyboardEvent) || event.key !== 'Escape')
      return;
    event.preventDefault();
    this.closeMobileMenu(true);
  }

  lock(): void {
    this.admin.lock();
  }

  protected onFooterLicencesToggle(event: Event): void {
    const details = event.currentTarget as HTMLDetailsElement;
    if (!details.open || this.iucnCitationFetched || this.iucnCitationLoading()) return;

    this.iucnCitationLoading.set(true);
    this.iucnCitationError.set(false);
    this.animalService.getIucnCitation().subscribe({
      next: ({ citation }) => {
        this.iucnCitationFetched = true;
        this.iucnCitationLoading.set(false);
        if (typeof citation === 'string' && citation.trim()) this.iucnCitation.set(citation);
      },
      error: () => {
        this.iucnCitationLoading.set(false);
        this.iucnCitationError.set(true);
      },
    });
  }
}
