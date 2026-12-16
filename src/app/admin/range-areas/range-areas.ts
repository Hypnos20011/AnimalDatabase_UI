import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { RangeAreaReviewService, type RangeAreaReviewItem } from './range-area-review.service';

const RANGE_AREA_NAMES: Record<string, string> = {
  africa: 'Africa',
  antarctica: 'Antarctica',
  asia: 'Asia',
  'southeast asia': 'Southeast Asia',
  europe: 'Europe',
  'north america': 'North America',
  'south america': 'South America',
  oceania: 'Oceania (legacy)',
  australia: 'Australia',
  'new zealand': 'New Zealand',
  'new guinea': 'New Guinea',
  'pacific islands': 'Pacific Islands',
  'atlantic ocean': 'Atlantic Ocean',
  'pacific ocean': 'Pacific Ocean',
  'indian ocean': 'Indian Ocean',
  'arctic ocean': 'Arctic Ocean',
  'southern ocean': 'Southern Ocean',
  worldwide: 'Worldwide',
};

@Component({
  selector: 'app-range-areas',
  imports: [RouterLink],
  templateUrl: './range-areas.html',
  styleUrl: './range-areas.css',
})
export class RangeAreas {
  private readonly service = inject(RangeAreaReviewService);
  private readonly destroyRef = inject(DestroyRef);
  readonly legacyOceania = signal<RangeAreaReviewItem[]>([]);
  readonly asiaReview = signal<RangeAreaReviewItem[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly legacyCount = computed(() => this.legacyOceania().length);
  readonly asiaCount = computed(() => this.asiaReview().length);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.service
      .getReview()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (review) => {
          this.legacyOceania.set(review.legacyOceania);
          this.asiaReview.set(review.asiaReview);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loadError.set(rangeAreaLoadErrorMessage(error));
          this.loading.set(false);
        },
      });
  }

  rangeAreaName(id: string): string {
    return RANGE_AREA_NAMES[id] ?? id;
  }

  rangeKindLabel(kind: string | null): string {
    return kind === 'endemicTo' ? 'Endemic to' : kind === 'foundIn' ? 'Found in' : 'Range text';
  }
}

function rangeAreaLoadErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 404) {
      return 'The range areas review endpoint is not available yet. Deploy the API update to use this page.';
    }
    if (error.status === 401)
      return 'Your admin session has expired. Unlock again to load range areas.';
    if (error.status === 403) return 'Admin access is required to load range areas.';
  }
  return 'Could not load range areas. Try again.';
}
