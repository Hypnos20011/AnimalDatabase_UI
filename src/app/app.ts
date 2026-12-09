import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { RandomAnimalService } from './shared/random-animal.service';
import { BackToOriginService } from './shared/back-to-origin.service';
import { AdminKeyService } from './admin/admin-key.service';
import { CompareService } from './compare/compare.service';
import { FavoritesService } from './animals-list/favorites.service';
import { AnimalService } from './shared/animal.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private random = inject(RandomAnimalService);
  private readonly backToOrigin = inject(BackToOriginService);
  protected admin = inject(AdminKeyService);
  protected compare = inject(CompareService);
  protected favorites = inject(FavoritesService);
  private readonly animalService = inject(AnimalService);
  protected readonly title = signal('Unusual Animals');
  protected readonly iucnCitation = signal<string | null>(null);
  protected readonly footerLicencesOpen = signal(false);
  private iucnCitationRequested = false;

  openRandom(): void {
    this.random.open();
  }

  lock(): void {
    this.admin.lock();
  }

  protected onFooterLicencesToggle(event: Event): void {
    const details = event.currentTarget as HTMLDetailsElement;
    this.footerLicencesOpen.set(details.open);
    if (!details.open || this.iucnCitationRequested) return;

    this.iucnCitationRequested = true;
    this.animalService.getIucnCitation().subscribe({
      next: ({ citation }) => {
        if (typeof citation === 'string' && citation.trim()) this.iucnCitation.set(citation);
      },
      error: () => {},
    });
  }
}
