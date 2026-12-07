import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { RandomAnimalService } from './shared/random-animal.service';
import { BackToOriginService } from './shared/back-to-origin.service';
import { AdminKeyService } from './admin/admin-key.service';
import { CompareService } from './compare/compare.service';
import { FavoritesService } from './animals-list/favorites.service';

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
  protected readonly title = signal('Unusual Animals');

  openRandom(): void {
    this.random.open();
  }

  lock(): void {
    this.admin.lock();
  }
}
