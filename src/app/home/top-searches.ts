import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, Subject, switchMap } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { TopSearch } from '../animal-model/top-search.model';
import { AnimalCard } from '../shared/animal-card/animal-card';
import { AnimalListState } from '../animals-list/animal-list-state';
import { TopSearchDays } from '../animals-list/top-search-window';
import { LanguageService } from '../shared/i18n/language.service';
import { Language } from '../shared/i18n/languages';
import { SearchService } from '../animals-list/search.service';
import { scrollCardRow } from '../shared/card-row-scroll';
import { HorizontalWheelScroll } from '../shared/horizontal-wheel-scroll.directive';
import { mapTopSearchCards, TopSearchCard } from './home-data';

const SEARCH_TABS: readonly {
  days: TopSearchDays;
  key: 'home.top.tab.7' | 'home.top.tab.30' | 'home.top.tab.all';
}[] = [
  { days: 7, key: 'home.top.tab.7' },
  { days: 30, key: 'home.top.tab.30' },
  { days: 0, key: 'home.top.tab.all' },
];

@Component({
  selector: 'app-home-top-searches',
  imports: [AnimalCard, HorizontalWheelScroll],
  templateUrl: './top-searches.html',
  styleUrl: './top-searches.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeTopSearches {
  protected readonly searchTabs = SEARCH_TABS;
  readonly animals = input<Animal[]>([]);
  protected readonly i18n = inject(LanguageService);
  protected readonly days = inject(AnimalListState).topSearchDays;
  private readonly search = inject(SearchService);
  private readonly row = viewChild<ElementRef<HTMLElement>>('row');
  private readonly tabs = viewChildren<ElementRef<HTMLButtonElement>>('tab');
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  private readonly rows = signal<TopSearch[]>([]);
  protected readonly cards = signal<TopSearchCard[]>([]);
  protected readonly low = signal(false);
  private readonly requests = new Subject<{ days: TopSearchDays; language: Language }>();

  constructor() {
    this.requests
      .pipe(
        switchMap(({ days, language }) => {
          this.loading.set(true);
          this.failed.set(false);
          return this.search.getTop(5, days).pipe(
            map((rows) => ({ rows, failed: false })),
            catchError(() => of({ rows: [], failed: true })),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ rows, failed }) => {
        this.rows.set(rows);
        this.failed.set(failed);
        this.loading.set(false);
        this.refreshCards();
      });

    effect(() => {
      const days = this.days();
      const language = this.i18n.language();
      this.requests.next({ days, language });
    });

    effect(() => {
      this.animals();
      this.rows();
      this.refreshCards();
    });
  }

  protected selectDays(days: TopSearchDays): void {
    if (this.days() !== days) this.days.set(days);
  }

  protected onTabKeydown(event: KeyboardEvent, current: TopSearchDays): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const index = SEARCH_TABS.findIndex((tab) => tab.days === current);
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % SEARCH_TABS.length;
    else if (event.key === 'ArrowLeft')
      next = (index - 1 + SEARCH_TABS.length) % SEARCH_TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = SEARCH_TABS.length - 1;
    else return;
    event.preventDefault();
    const tab = SEARCH_TABS[next];
    this.selectDays(tab.days);
    this.tabs()
      .find((item) => Number(item.nativeElement.dataset['days']) === tab.days)
      ?.nativeElement.focus();
  }

  protected onRowKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const row = this.row()?.nativeElement;
    if (row) scrollCardRow(row, event.key === 'ArrowRight' ? 1 : -1);
  }

  protected showAllTime(): void {
    this.selectDays(0);
  }

  protected tabLabel(days: TopSearchDays): string {
    const tab = SEARCH_TABS.find((item) => item.days === days)!;
    return this.i18n.t(tab.key);
  }

  protected searchCount(count: number): string {
    return this.i18n.tPlural('home.top.count', count);
  }

  protected refresh(): void {
    this.requests.next({ days: this.days(), language: this.i18n.language() });
  }

  private refreshCards(): void {
    const cards = mapTopSearchCards(this.rows(), this.animals());
    this.cards.set(cards);
    this.low.set(!this.loading() && !this.failed() && cards.length < 3);
  }
}
