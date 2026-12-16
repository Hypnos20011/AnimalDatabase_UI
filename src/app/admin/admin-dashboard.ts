import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AdminKeyService } from './admin-key.service';
import { RangeAreaReviewService } from './range-areas/range-area-review.service';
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
  private rangeAreaReview = inject(RangeAreaReviewService);
  private destroyRef = inject(DestroyRef);

  pendingCount = signal<number | null>(null);
  reviewLoadState = signal<'loading' | 'ready' | 'error'>('loading');
  rangeAreaCounts = signal<{ legacyOceania: number; asiaReview: number } | null>(null);
  rangeAreaLoadState = signal<'loading' | 'ready' | 'error'>('loading');
  reviewCountLabel = computed(() => {
    const count = this.pendingCount();
    if (count === null)
      return this.reviewLoadState() === 'loading'
        ? 'Review count is loading'
        : 'Review count is unavailable';
    return `${count} ${count === 1 ? 'animal' : 'animals'} waiting for review`;
  });
  rangeAreaCountText = computed(() => {
    const counts = this.rangeAreaCounts();
    return counts ? `${counts.legacyOceania} Oceania · ${counts.asiaReview} Asia` : '—';
  });
  rangeAreaCountLabel = computed(() => {
    const counts = this.rangeAreaCounts();
    if (!counts) {
      return this.rangeAreaLoadState() === 'loading'
        ? 'Range area counts are loading'
        : 'Range area counts are unavailable';
    }
    return `${counts.legacyOceania} legacy Oceania animals; ${counts.asiaReview} Asia animals to review`;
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
    if (this.admin.role() !== 'admin') return;
    this.rangeAreaReview
      .getReview()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (review) => {
          this.rangeAreaCounts.set({
            legacyOceania: review.legacyOceania.length,
            asiaReview: review.asiaReview.length,
          });
          this.rangeAreaLoadState.set('ready');
        },
        error: () => {
          this.rangeAreaCounts.set(null);
          this.rangeAreaLoadState.set('error');
        },
      });
  }
}
