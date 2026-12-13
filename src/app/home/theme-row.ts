import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Animal } from '../animal-model/animal.model';
import { AnimalCard } from '../shared/animal-card/animal-card';
import { scrollCardRow } from '../shared/card-row-scroll';
import { HorizontalWheelScroll } from '../shared/horizontal-wheel-scroll.directive';

export interface ThemeCard {
  animal: Animal;
  line: string;
  badge?: string;
  badgeStatus?: string | null;
}

@Component({
  selector: 'app-home-theme-row',
  imports: [AnimalCard, RouterLink, HorizontalWheelScroll],
  templateUrl: './theme-row.html',
  styleUrl: './theme-row.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeThemeRow {
  readonly title = input.required<string>();
  readonly titleId = input.required<string>();
  readonly cards = input<ThemeCard[]>([]);
  readonly carousel = input(false);
  readonly autoFit = input(false);
  readonly seeAllUrl = input<string | null>(null);
  readonly queryParams = input<Record<string, string> | null>(null);
  readonly seeAllText = input('');
  private readonly row = viewChild<ElementRef<HTMLElement>>('row');
  private readonly destroyRef = inject(DestroyRef);
  private readonly visibleCardCount = signal<number | null>(null);
  protected readonly visibleCards = computed(() => {
    const count = this.visibleCardCount();
    if (count !== null) return this.cards().slice(0, count);
    return this.carousel() && window.innerWidth <= 600 ? this.cards().slice(0, 8) : this.cards();
  });

  constructor() {
    afterNextRender(() => {
      const row = this.row()?.nativeElement;
      if (!row) return;

      const updateVisibleCardCount = () => {
        if (window.innerWidth <= 600) {
          this.visibleCardCount.set(null);
          return;
        }
        const columns = window.getComputedStyle(row).gridTemplateColumns.trim();
        if (!columns || columns === 'none') return;
        this.visibleCardCount.set(columns.split(/\s+/).length);
      };

      updateVisibleCardCount();
      const observer =
        typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateVisibleCardCount);
      observer?.observe(row);
      window.addEventListener('resize', updateVisibleCardCount);
      this.destroyRef.onDestroy(() => {
        observer?.disconnect();
        window.removeEventListener('resize', updateVisibleCardCount);
      });
    });
  }

  protected onRowKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const row = this.row()?.nativeElement;
    if (row) scrollCardRow(row, event.key === 'ArrowRight' ? 1 : -1);
  }
}
