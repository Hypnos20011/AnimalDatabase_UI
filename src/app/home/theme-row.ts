import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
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

  protected onRowKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const row = this.row()?.nativeElement;
    if (row) scrollCardRow(row, event.key === 'ArrowRight' ? 1 : -1);
  }
}
