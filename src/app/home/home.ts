import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { FavoriteItem, FavoritesService } from '../animals-list/favorites.service';
import { RecentlyViewedItem, RecentlyViewedService } from '../animals-list/recently-viewed.service';
import { LanguageService } from '../shared/i18n/language.service';
import { formatMeasurementRange } from '../shared/unit-conversion';
import { splitProfile, profileSnippet } from '../shared/profile';
import { isPublicAnimal } from '../shared/animal-status';
import { featuredForDate } from './featured-rotation';
import {
  classCounts,
  habitatCounts,
  longestLivedAnimals,
  mostAtRisk,
  tiniestAnimals,
} from './home-data';
import { HomeHero } from './home-hero';
import { HomeTopSearches } from './top-searches';
import { HomeThemeRow, ThemeCard } from './theme-row';
import { HomeChipSection } from './chip-section';
import { viennaDateKey } from '../shared/vienna-date';

@Component({
  selector: 'app-home',
  imports: [RouterLink, HomeHero, HomeTopSearches, HomeThemeRow, HomeChipSection],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  protected readonly i18n = inject(LanguageService);
  protected readonly animals = signal<Animal[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly searchText = signal('');
  private readonly retryCount = signal(0);
  private readonly catalog = inject(AnimalCatalogService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly favorites = inject(FavoritesService);
  private readonly recentlyViewed = inject(RecentlyViewedService);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: null });
  private readonly kindsSection = viewChild<ElementRef<HTMLElement>>('kindsSection');
  private readonly habitatsSection = viewChild<ElementRef<HTMLElement>>('habitatsSection');
  private lastScheduledFragment: string | null = null;
  private readonly day = viennaDateKey(new Date());

  protected readonly featured = computed(() => featuredForDate(this.animals(), this.day));
  protected readonly atRisk = computed(() =>
    mostAtRisk(this.animals(), this.i18n.language())
      .slice(0, 8)
      .map((animal) =>
        this.card(animal, this.i18n.tValue('iucn', animal.iucnStatus ?? ''), animal.iucnStatus),
      ),
  );
  protected readonly tiniest = computed(() =>
    tiniestAnimals(this.animals(), this.i18n.language())
      .slice(0, 8)
      .map((animal) => {
        const value = animal.lengthMmMax ?? animal.lengthMmMin!;
        const range = formatMeasurementRange(
          value,
          value,
          'length',
          this.i18n.language(),
          this.unitWords(),
        );
        return this.card(animal, this.i18n.t('home.tiny.value', { length: range }));
      }),
  );
  protected readonly longest = computed(() =>
    longestLivedAnimals(this.animals(), this.i18n.language())
      .slice(0, 8)
      .map((animal) => {
        const months = animal.lifespanMonthsMax ?? animal.lifespanMonthsMin!;
        return this.card(animal, this.i18n.tPlural('home.longest.value', Math.round(months / 12)));
      }),
  );
  protected readonly kinds = computed(() => classCounts(this.animals(), this.i18n.language()));
  protected readonly habitats = computed(() => habitatCounts(this.animals(), this.i18n.language()));
  protected readonly recentItems = computed(() =>
    this.matchStored(this.recentlyViewed.recent(), (item) => item.id),
  );
  protected readonly favoriteItems = computed(() =>
    this.matchStored(this.favorites.favorites(), (item) => item.id),
  );
  protected readonly riskQuery = computed(() => {
    const statuses = ['critically endangered', 'endangered', 'vulnerable'];
    if (this.animals().some((animal) => animal.iucnStatus === 'extinct in the wild')) {
      statuses.push('extinct in the wild');
    }
    return { status: statuses.join(',') };
  });
  protected readonly browseText = computed(() =>
    this.i18n.tPlural('home.browseAll', this.animals().length),
  );

  constructor() {
    effect((onCleanup) => {
      const language = this.i18n.language();
      this.retryCount();
      this.loading.set(true);
      this.failed.set(false);
      const request: Subscription = this.catalog.publicAnimals(language).subscribe({
        next: (animals) => {
          this.animals.set(animals.filter(isPublicAnimal));
          this.loading.set(false);
        },
        error: () => {
          this.animals.set([]);
          this.failed.set(true);
          this.loading.set(false);
        },
      });
      onCleanup(() => request.unsubscribe());
    });

    effect(() => {
      const fragment = this.fragment();
      if (!fragment) {
        this.lastScheduledFragment = null;
        return;
      }
      if (this.loading() || this.failed() || fragment === this.lastScheduledFragment) return;
      this.lastScheduledFragment = fragment;
      afterNextRender(() => this.scrollToFragment(fragment), { injector: this.injector });
    });
  }

  protected retry(): void {
    this.retryCount.update((count) => count + 1);
  }

  protected setSearchText(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }

  protected submitSearch(event: SubmitEvent): void {
    event.preventDefault();
    const query = this.searchText().trim();
    void this.router.navigate(['/animals'], { queryParams: { q: query || null } });
  }

  protected rowTitle(key: Parameters<LanguageService['t']>[0]): string {
    return this.i18n.t(key);
  }

  protected seeAll(): string {
    return this.i18n.t('home.seeAll');
  }

  protected recentCards(): ThemeCard[] {
    return this.recentItems().map((animal) => this.card(animal));
  }

  protected favoriteCards(): ThemeCard[] {
    return this.favoriteItems().map((animal) => this.card(animal));
  }

  protected browseUrl(): string[] {
    return ['/animals'];
  }

  private card(animal: Animal, badge?: string, badgeStatus?: string | null): ThemeCard {
    const profile = splitProfile(animal.profile);
    const text = profile.funFact || firstSentence(profile.text);
    return {
      animal,
      line: profileSnippet(text, 150),
      ...(badge ? { badge } : {}),
      ...(badgeStatus ? { badgeStatus } : {}),
    };
  }

  private matchStored<T extends FavoriteItem | RecentlyViewedItem>(
    stored: readonly T[],
    getId: (item: T) => number,
  ): Animal[] {
    const byId = new Map(
      this.animals()
        .filter(isPublicAnimal)
        .map((animal) => [animal.id, animal]),
    );
    return stored.flatMap((item) => {
      const animal = byId.get(getId(item));
      return animal ? [animal] : [];
    });
  }

  private unitWords() {
    return {
      month: { one: this.i18n.t('unit.month'), other: this.i18n.t('unit.months') },
      year: { one: this.i18n.t('unit.year'), other: this.i18n.t('unit.years') },
    };
  }

  private scrollToFragment(fragment: string): void {
    const sectionHost =
      fragment === 'kinds'
        ? this.kindsSection()?.nativeElement
        : fragment === 'habitats'
          ? this.habitatsSection()?.nativeElement
          : undefined;
    const section = sectionHost?.querySelector<HTMLElement>('.chip-section');
    const heading = section?.querySelector<HTMLElement>('h2');
    const target = section && heading ? { section, heading } : null;
    if (!target?.section || !target.heading) return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    target.section.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    target.heading.focus({ preventScroll: true });
    untracked(
      () =>
        void this.router.navigate([], {
          relativeTo: this.route,
          fragment: undefined,
          replaceUrl: true,
        }),
    );
  }
}

function firstSentence(value: string): string {
  return value.split(/(?<=[.!?])\s+/u, 1)[0] ?? '';
}
