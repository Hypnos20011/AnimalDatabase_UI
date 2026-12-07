import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AdminKeyService } from './admin-key.service';
import { AnimalService } from '../shared/animal.service';

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.css',
})
export class AdminDashboard {
  protected admin = inject(AdminKeyService);
  private animals = inject(AnimalService);
  private destroyRef = inject(DestroyRef);

  pendingCount = signal<number | null>(null);
  reviewLoadState = signal<'loading' | 'ready' | 'error'>('loading');
  reviewCountLabel = computed(() => {
    const count = this.pendingCount();
    if (count === null)
      return this.reviewLoadState() === 'loading'
        ? 'Review count is loading'
        : 'Review count is unavailable';
    return `${count} ${count === 1 ? 'animal' : 'animals'} waiting for review`;
  });
  constructor() {
    this.animals
      .pendingReview()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (animals) => {
          this.pendingCount.set(animals.length);
          this.reviewLoadState.set('ready');
        },
        error: () => {
          this.pendingCount.set(null);
          this.reviewLoadState.set('error');
        },
      });
  }
}
