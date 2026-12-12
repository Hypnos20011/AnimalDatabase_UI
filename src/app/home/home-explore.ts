import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
  viewChildren,
  ElementRef,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnimalRow } from '../shared/animal-row/animal-row';
import type { ThemeCard } from './theme-row';

type ExploreTheme = 'tiny' | 'longest';

@Component({
  selector: 'app-home-explore',
  imports: [AnimalRow, RouterLink],
  templateUrl: './home-explore.html',
  styleUrl: './home-explore.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeExplore {
  readonly tinyCards = input<ThemeCard[]>([]);
  readonly longestCards = input<ThemeCard[]>([]);
  readonly tinyUrl = input.required<string>();
  readonly longestUrl = input.required<string>();
  readonly seeAllText = input('See all');
  private readonly selectedTheme = signal<ExploreTheme>('tiny');
  private readonly tabs = viewChildren<ElementRef<HTMLButtonElement>>('tab');

  protected readonly activeTheme = computed(() => {
    const selected = this.selectedTheme();
    if (selected === 'tiny' && this.tinyCards().length === 0) return 'longest';
    if (selected === 'longest' && this.longestCards().length === 0) return 'tiny';
    return selected;
  });
  protected readonly activeCards = computed(() =>
    this.activeTheme() === 'tiny' ? this.tinyCards() : this.longestCards(),
  );
  protected readonly activeUrl = computed(() =>
    this.activeTheme() === 'tiny' ? this.tinyUrl() : this.longestUrl(),
  );

  protected selectTheme(theme: ExploreTheme): void {
    this.selectedTheme.set(theme);
  }

  protected onTabKeydown(event: KeyboardEvent, theme: ExploreTheme): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next: ExploreTheme =
      event.key === 'Home'
        ? 'tiny'
        : event.key === 'End'
          ? 'longest'
          : theme === 'tiny'
            ? 'longest'
            : 'tiny';
    this.selectTheme(next);
    this.tabs()
      .find((tab) => tab.nativeElement.dataset['theme'] === next)
      ?.nativeElement.focus();
  }
}
