import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { displayLabel } from '../../shared/display-labels';
import { HabitatTypeReviewService } from './habitat-type-review.service';
import type { HabitatTypeReviewItem } from './habitat-type-review.service';

@Component({
  selector: 'app-habitat-review',
  imports: [RouterLink],
  templateUrl: './habitat-review.html',
  styleUrl: './habitat-review.css',
})
export class HabitatReview {
  private readonly service = inject(HabitatTypeReviewService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly displayLabel = displayLabel;
  readonly rows = signal<HabitatTypeReviewItem[]>([]);
  readonly visibleRows = computed(() =>
    this.rows().filter((row) => !this.skippedIds().has(row.id)),
  );
  readonly skippedIds = signal<ReadonlySet<number>>(new Set());
  readonly selectedById = signal<ReadonlyMap<number, readonly string[]>>(new Map());
  readonly actionErrors = signal<ReadonlyMap<number, string>>(new Map());
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly busy = signal<number | null>(null);
  readonly remainingCount = computed(() => this.visibleRows().length);
  readonly remainingLabel = computed(() => {
    const count = this.remainingCount();
    return `${count} ${count === 1 ? 'animal' : 'animals'} left to review`;
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.service
      .getReviewItems()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.rows.set(rows);
          this.selectedById.set(new Map(rows.map((row) => [row.id, [...row.suggestedNewTypes]])));
          this.skippedIds.set(new Set());
          this.actionErrors.set(new Map());
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loadError.set(reviewLoadErrorMessage(error));
          this.loading.set(false);
        },
      });
  }

  selectedTypes(id: number): readonly string[] {
    return this.selectedById().get(id) ?? [];
  }

  isSelected(id: number, type: string): boolean {
    return this.selectedTypes(id).includes(type);
  }

  toggleType(id: number, type: string): void {
    this.selectedById.update((current) => {
      const next = new Map(current);
      const selected = this.selectedTypes(id);
      next.set(
        id,
        selected.includes(type) ? selected.filter((item) => item !== type) : [...selected, type],
      );
      return next;
    });
    this.clearActionError(id);
  }

  skip(id: number): void {
    this.skippedIds.update((ids) => new Set(ids).add(id));
  }

  addSelected(row: HabitatTypeReviewItem): void {
    if (this.busy() !== null) return;
    const habitatTypes = [...this.selectedTypes(row.id)];
    if (habitatTypes.length === 0) return;
    this.busy.set(row.id);
    this.clearActionError(row.id);
    this.service
      .addSelectedTypes(row.id, habitatTypes)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.rows.update((rows) => rows.filter((item) => item.id !== row.id));
          this.busy.set(null);
        },
        error: (error: unknown) => {
          const message = reviewErrorMessage(error);
          this.actionErrors.update((errors) => new Map(errors).set(row.id, message));
          const currentTypes = currentHabitatTypes(error);
          if (currentTypes) {
            this.rows.update((rows) =>
              rows.map((item) =>
                item.id === row.id ? { ...item, currentHabitatTypes: currentTypes } : item,
              ),
            );
          }
          this.busy.set(null);
        },
      });
  }

  actionError(id: number): string {
    return this.actionErrors().get(id) ?? '';
  }

  private clearActionError(id: number): void {
    this.actionErrors.update((errors) => {
      if (!errors.has(id)) return errors;
      const next = new Map(errors);
      next.delete(id);
      return next;
    });
  }
}

function reviewErrorMessage(error: unknown): string {
  const status = error instanceof HttpErrorResponse ? error.status : 0;
  const message = responseMessage(error instanceof HttpErrorResponse ? error.error : null);
  if (status === 400)
    return message ?? 'The selected habitat types were rejected. Check your selection.';
  if (status === 404) return 'That animal no longer exists.';
  if (status === 409)
    return (
      message ?? 'The habitat types could not be added because the saved list changed or is full.'
    );
  if (status === 401) return 'Your admin session has expired. Unlock again to continue.';
  if (status === 403) return 'You do not have permission to perform this action.';
  return message ?? 'Could not add habitat types. Try again.';
}

function reviewLoadErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 401) {
    return 'Your admin session has expired. Unlock again to load habitat suggestions.';
  }
  if (error instanceof HttpErrorResponse && error.status === 403) {
    return 'Admin access is required to load habitat suggestions.';
  }
  return 'Could not load habitat review items. Try again.';
}

function responseMessage(body: unknown): string | null {
  if (typeof body === 'string' && body.trim()) return body.trim();
  if (!body || typeof body !== 'object') return null;
  const record = body as Record<string, unknown>;
  for (const key of ['message', 'detail', 'title']) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function currentHabitatTypes(error: unknown): string[] | null {
  if (!(error instanceof HttpErrorResponse) || !error.error || typeof error.error !== 'object') {
    return null;
  }
  const values = (error.error as Record<string, unknown>)['habitatTypes'];
  return Array.isArray(values) && values.every((value) => typeof value === 'string')
    ? values
    : null;
}
