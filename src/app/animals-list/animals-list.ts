import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  Injector,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, NavigationStart, Router } from '@angular/router';
import { AnimalService } from '../shared/animal.service';
import { Animal } from '../animal-model/animal.model';
import { AnimalListState, ListView, SortOption } from './animal-list-state';
import { SearchService } from './search.service';
import {
  matchAnimal,
  matchHint,
  matchRank,
  normalizeText,
  SearchMatch,
  suggestAnimals,
} from './animal-search';
import { filter, Subscription } from 'rxjs';
import { iucnLabel, iucnRank } from '../shared/iucn';
import { LanguageService } from '../shared/i18n/language.service';
import { TranslationKey } from '../shared/i18n/en';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Language } from '../shared/i18n/languages';
import { FavoritesService } from './favorites.service';
import { CompareService } from '../compare/compare.service';
import { RandomAnimalService } from '../shared/random-animal.service';
import { AdminKeyService } from '../admin/admin-key.service';
import { animalStatusLabel, isPublicAnimal } from '../shared/animal-status';
import { convertUnit } from '../shared/unit-conversion';
import { parseListQueryParams } from './list-query-params';
import { AnimalSearchBox } from '../shared/animal-search-box/animal-search-box';
import { AnimalCard } from '../shared/animal-card/animal-card';
import { AnimalRow } from '../shared/animal-row/animal-row';
import { ListFiltersDialog } from './list-filters-dialog';
import { ListCompareTray } from './list-compare-tray';

const PAGE_SIZE = 36;
const resultSignatures = new WeakMap<AnimalListState, string>();

interface AnimalListTile {
  animal: Animal;
  subtitle: string | null;
  badge: string;
  badgeStatus: string;
  line: string;
  stat: string;
  statStatus: string;
  isFavorite: boolean;
  isCompared: boolean;
  favoriteLabel: string;
  compareLabel: string;
  reviewStatus: string | null;
}

interface ActiveFilter {
  id: string;
  name: string;
  text: string;
  type: 'class' | 'status' | 'habitat' | 'wild' | 'length' | 'weight';
  value?: string;
}

@Component({
  selector: 'app-animals-list',
  imports: [
    CommonModule,
    AnimalSearchBox,
    AnimalCard,
    AnimalRow,
    ListFiltersDialog,
    ListCompareTray,
  ],
  templateUrl: './animals-list.html',
  styleUrl: './animals-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'closeFilters()',
    '(document:keydown)': 'onDocumentKeydown($event)',
  },
})
export class AnimalsList {
  private animalService = inject(AnimalService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private state = inject(AnimalListState);
  private searchService = inject(SearchService);
  protected i18n = inject(LanguageService);
  private favoritesService = inject(FavoritesService);
  protected compare = inject(CompareService);
  private random = inject(RandomAnimalService);
  protected admin = inject(AdminKeyService);
  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private searchBox = viewChild(AnimalSearchBox);
  private filtersButton = viewChild<ElementRef<HTMLButtonElement>>('filtersButton');
  private results = viewChild<ElementRef<HTMLElement>>('results');

  private loadedAnimals = signal<Animal[]>([]);
  private loadedKey = signal<string | null>(null);
  animals = computed(() => {
    const animals = this.loadedAnimals();
    const key = this.admin.key();
    return key && key === this.loadedKey() ? animals : animals.filter(isPublicAnimal);
  });
  loading = signal(true);
  error = signal(false);

  query = this.state.query;
  selectedClasses = this.state.selectedClasses;
  selectedStatuses = this.state.selectedStatuses;
  selectedHabitats = this.state.selectedHabitats;
  filterType = this.state.filterType;
  lengthFrom = this.state.lengthFrom;
  lengthTo = this.state.lengthTo;
  weightFrom = this.state.weightFrom;
  weightTo = this.state.weightTo;
  sortBy = this.state.sortBy;
  favoritesOnly = this.state.favoritesOnly;
  visibleCount = this.state.visibleCount;
  listView = this.state.listView;
  filtersOpen = signal(false);
  private retryCount = signal(0);

  readonly sortOptions: { value: SortOption; labelKey: TranslationKey }[] = [
    { value: 'relevance', labelKey: 'list.sort.relevance' },
    { value: 'name-asc', labelKey: 'list.sort.nameAsc' },
    { value: 'name-desc', labelKey: 'list.sort.nameDesc' },
    { value: 'length-desc', labelKey: 'list.sort.lengthDesc' },
    { value: 'length-asc', labelKey: 'list.sort.lengthAsc' },
    { value: 'weight-desc', labelKey: 'list.sort.weightDesc' },
    { value: 'weight-asc', labelKey: 'list.sort.weightAsc' },
    { value: 'newest', labelKey: 'list.sort.newest' },
  ];
  favoriteIds = this.favoritesService.ids;
  private comparedIds = computed(() => new Set(this.compare.ids()));
  compareItems = computed(() => {
    const byId = new Map(this.animals().map((animal) => [animal.id, animal]));
    return this.compare
      .selection()
      .map((item) => byId.get(item.id))
      .filter((animal): animal is Animal => animal !== undefined);
  });
  private animalsRequest?: Subscription;
  private restoredScroll = false;
  private skipNextScrollCapture = false;
  readonly skeletons = Array.from({ length: 8 }, (_, index) => index);

  statusCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const animal of this.animals()) {
      if (animal.iucnStatus)
        counts.set(animal.iucnStatus, (counts.get(animal.iucnStatus) ?? 0) + 1);
    }
    return counts;
  });

  habitatCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const animal of this.animals()) {
      for (const habitat of animal.habitatTypes ?? []) {
        counts.set(habitat, (counts.get(habitat) ?? 0) + 1);
      }
    }
    return counts;
  });

  activeFilterCount = computed(
    () =>
      this.selectedClasses().size +
      this.selectedStatuses().size +
      (this.filterType() === 'wild' ? 1 : 0) +
      (this.lengthFrom() !== null || this.lengthTo() !== null ? 1 : 0) +
      (this.weightFrom() !== null || this.weightTo() !== null ? 1 : 0) +
      this.selectedHabitats().size +
      (this.favoritesOnly() ? 1 : 0),
  );

  searchMatches = computed(() => {
    const matches = new Map<number, SearchMatch>();
    const query = this.query();
    if (!normalizeText(query)) return matches;
    for (const animal of this.animals()) {
      const match = matchAnimal(animal, query);
      if (match) matches.set(animal.id, match);
    }
    return matches;
  });

  suggestions = computed(() => suggestAnimals(this.animals(), this.query()));

  availableClasses = computed(() => {
    const set = new Set<string>();
    for (const a of this.animals()) {
      if (a.taxonomicClass) set.add(a.taxonomicClass);
    }
    return Array.from(set).sort();
  });

  availableStatuses = computed(() => {
    const set = new Set<string>();
    for (const a of this.animals()) {
      if (a.iucnStatus) set.add(a.iucnStatus);
    }
    return Array.from(set).sort((a, b) => iucnRank(a) - iucnRank(b));
  });

  availableHabitats = computed(() => {
    const set = new Set<string>();
    for (const a of this.animals()) {
      for (const habitat of a.habitatTypes ?? []) {
        if (habitat) set.add(habitat);
      }
    }
    return Array.from(set).sort();
  });

  filteredAnimals = computed(() => {
    const hasQuery = normalizeText(this.query()).length > 0;
    const matches = this.searchMatches();
    const classes = this.selectedClasses();
    const statuses = this.selectedStatuses();
    const habitats = this.selectedHabitats();
    const type = this.filterType();
    const toMillimeters = (value: number | null) => convertUnit(value, 'length', 'cm', 'mm');
    const toGrams = (value: number | null) => convertUnit(value, 'weight', 'kg', 'g');
    const lengthFrom = toMillimeters(this.lengthFrom());
    const lengthTo = toMillimeters(this.lengthTo());
    const weightFrom = toGrams(this.weightFrom());
    const weightTo = toGrams(this.weightTo());
    const favoriteIds = this.favoritesOnly() ? this.favoriteIds() : null;

    return this.animals().filter((animal) => {
      if (hasQuery && !matches.has(animal.id)) return false;

      if (favoriteIds && !favoriteIds.has(animal.id)) return false;

      if (classes.size > 0 && (!animal.taxonomicClass || !classes.has(animal.taxonomicClass))) {
        return false;
      }

      if (
        habitats.size > 0 &&
        !(animal.habitatTypes ?? []).some((habitat) => habitats.has(habitat))
      ) {
        return false;
      }

      if (statuses.size > 0 && (!animal.iucnStatus || !statuses.has(animal.iucnStatus))) {
        return false;
      }

      if (!this.inRange(animal.lengthMmMin, animal.lengthMmMax, lengthFrom, lengthTo)) {
        return false;
      }

      if (!this.inRange(animal.weightGramsMin, animal.weightGramsMax, weightFrom, weightTo)) {
        return false;
      }

      return !(type === 'wild' && animal.isDomesticated);
    });
  });

  sortedAnimals = computed(() => {
    const sort = this.sortBy();
    const list = [...this.filteredAnimals()];
    const byName = (a: Animal, b: Animal) => a.commonName.localeCompare(b.commonName);
    const matches = this.searchMatches();
    const byRelevance = (a: Animal, b: Animal) =>
      matchRank(matches.get(a.id)) - matchRank(matches.get(b.id)) || byName(a, b);
    const byNumber = (
      value: (a: Animal) => number | null,
      descending: boolean,
    ): ((a: Animal, b: Animal) => number) => {
      return (a, b) => {
        const x = value(a);
        const y = value(b);
        if (x === null && y === null) return byName(a, b);
        if (x === null) return 1;
        if (y === null) return -1;
        return (descending ? y - x : x - y) || byName(a, b);
      };
    };
    const length = (a: Animal) => a.lengthMmMax ?? a.lengthMmMin;
    const weight = (a: Animal) => a.weightGramsMax ?? a.weightGramsMin;

    switch (sort) {
      case 'relevance':
        return list.sort(byRelevance);
      case 'name-desc':
        return list.sort((a, b) => byName(b, a));
      case 'length-desc':
        return list.sort(byNumber(length, true));
      case 'length-asc':
        return list.sort(byNumber(length, false));
      case 'weight-desc':
        return list.sort(byNumber(weight, true));
      case 'weight-asc':
        return list.sort(byNumber(weight, false));
      case 'newest':
        return list.sort((a, b) => b.id - a.id);
      default:
        return list.sort(byName);
    }
  });

  visibleAnimals = computed(() => this.sortedAnimals().slice(0, this.visibleCount()));
  hasMore = computed(() => this.visibleCount() < this.sortedAnimals().length);
  tiles = computed<AnimalListTile[]>(() => {
    const matches = this.searchMatches();
    const favoriteIds = this.favoriteIds();
    const comparedIds = this.comparedIds();
    const unlocked = this.admin.unlocked();
    return this.visibleAnimals().map((animal) => {
      const status = animal.iucnStatus;
      const reviewStatus = unlocked ? animalStatusLabel(animal.status) : null;
      const hint = matchHint(matches.get(animal.id));
      const isFavorite = favoriteIds.has(animal.id);
      const isCompared = comparedIds.has(animal.id);
      return {
        animal,
        subtitle: animal.scientificName,
        badge: this.i18n.tValue('iucn', iucnLabel(status)),
        badgeStatus: status ?? 'unknown',
        line: hint
          ? this.i18n.t(hint)
          : animal.taxonomicClass
            ? this.i18n.tValue('class', animal.taxonomicClass)
            : '',
        stat: this.i18n.tValue('iucn', iucnLabel(status)),
        statStatus: status ?? 'unknown',
        isFavorite,
        isCompared,
        favoriteLabel: this.i18n.t(isFavorite ? 'favorites.remove' : 'favorites.add', {
          name: animal.commonName,
        }),
        compareLabel: this.i18n.t(isCompared ? 'compare.remove' : 'compare.add', {
          name: animal.commonName,
        }),
        reviewStatus,
      };
    });
  });
  activeFilters = computed<ActiveFilter[]>(() => {
    const filters: ActiveFilter[] = [];
    for (const value of this.selectedClasses()) {
      const text = this.i18n.tValue('class', value);
      filters.push({ id: `class:${value}`, name: text, text, type: 'class', value });
    }
    for (const value of this.selectedStatuses()) {
      const text = this.i18n.tValue('iucn', value);
      filters.push({ id: `status:${value}`, name: text, text, type: 'status', value });
    }
    for (const value of this.selectedHabitats()) {
      const text = this.i18n.tValue('habitat', value);
      filters.push({ id: `habitat:${value}`, name: text, text, type: 'habitat', value });
    }
    if (this.filterType() === 'wild') {
      const text = this.i18n.t('list.filter.wildOnly');
      filters.push({ id: 'wild', name: text, text, type: 'wild' });
    }
    const length = this.rangeFilter(
      'length',
      'list.filter.length',
      this.lengthFrom(),
      this.lengthTo(),
      'cm',
    );
    const weight = this.rangeFilter(
      'weight',
      'list.filter.weight',
      this.weightFrom(),
      this.weightTo(),
      'kg',
    );
    if (length) filters.push(length);
    if (weight) filters.push(weight);
    return filters;
  });
  countText = computed(() => this.i18n.tPlural('list.count', this.filteredAnimals().length));
  showingText = computed(() =>
    this.i18n.t('list.showing', {
      shown: this.visibleAnimals().length,
      total: this.sortedAnimals().length,
    }),
  );
  isQueryOnly = computed(
    () => normalizeText(this.query()).length > 0 && this.activeFilterCount() === 0,
  );

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const filters = parseListQueryParams(params);
      if (!filters) return;

      this.state.visibleCount.set(PAGE_SIZE);
      this.query.set('');
      this.clearAll();
      this.sortBy.set('relevance');
      if (filters.query !== undefined) this.query.set(filters.query);
      if (filters.classes) this.selectedClasses.set(new Set(filters.classes));
      if (filters.habitats) this.selectedHabitats.set(new Set(filters.habitats));
      if (filters.statuses) this.selectedStatuses.set(new Set(filters.statuses));
      if (filters.favoritesOnly) this.favoritesOnly.set(true);
      if (filters.sortBy) this.sortBy.set(filters.sortBy);
      this.state.scrollY.set(0);
      this.skipNextScrollCapture = true;
      void this.router.navigate([], { queryParams: {}, replaceUrl: true }).then(
        () => (this.skipNextScrollCapture = false),
        () => (this.skipNextScrollCapture = false),
      );
    });
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        if (this.skipNextScrollCapture) {
          this.skipNextScrollCapture = false;
          return;
        }
        this.state.scrollY.set(window.scrollY);
      });
    effect(() => {
      const visible = this.filteredAnimals().filter(isPublicAnimal);
      const pool = visible.length > 0 ? visible : this.animals().filter(isPublicAnimal);
      this.state.randomPool.set(pool.map((animal) => animal.id));
    });
    effect(() => {
      const signature = JSON.stringify([
        this.query(),
        [...this.selectedClasses()].sort(),
        [...this.selectedStatuses()].sort(),
        [...this.selectedHabitats()].sort(),
        this.filterType(),
        this.lengthFrom(),
        this.lengthTo(),
        this.weightFrom(),
        this.weightTo(),
        this.favoritesOnly(),
        this.favoritesOnly() ? [...this.favoriteIds()].sort((a, b) => a - b) : [],
        this.sortBy(),
        this.i18n.language(),
        this.admin.key(),
      ]);
      const previous = resultSignatures.get(this.state);
      resultSignatures.set(this.state, signature);
      if (previous !== undefined && previous !== signature) this.state.visibleCount.set(PAGE_SIZE);
    });
    effect(() => {
      const language = this.i18n.language();
      const key = this.admin.key();
      this.retryCount();
      untracked(() => {
        if (key === null) this.loadedAnimals.update((animals) => animals.filter(isPublicAnimal));
        this.loadAnimals(language, key);
      });
    });
  }

  private loadAnimals(language: Language, key: string | null): void {
    this.animalsRequest?.unsubscribe();
    this.error.set(false);
    this.loading.set(true);
    this.animalsRequest = this.animalService
      .getAll(language)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          if (this.admin.key() !== key || this.i18n.language() !== language) return;
          this.loadedKey.set(key);
          this.loadedAnimals.set(data);
          this.loading.set(false);
          if (!this.restoredScroll) {
            this.restoredScroll = true;
            afterNextRender(() => window.scrollTo(0, this.state.scrollY()), {
              injector: this.injector,
            });
          }
        },
        error: () => {
          if (this.admin.key() !== key || this.i18n.language() !== language) return;
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }

  openFilters(): void {
    this.filtersOpen.set(true);
  }

  closeFilters(): void {
    if (!this.filtersOpen()) return;
    this.filtersOpen.set(false);
    afterNextRender(() => this.filtersButton()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  retry(): void {
    this.retryCount.update((count) => count + 1);
  }

  showMore(): void {
    const firstNewIndex = this.visibleCount();
    this.visibleCount.set(Math.min(firstNewIndex + PAGE_SIZE, this.sortedAnimals().length));
    afterNextRender(
      () => {
        const links = this.results()?.nativeElement.querySelectorAll<HTMLElement>(
          '.list-tile app-animal-card a.animal-card, .list-entry app-animal-row a.collection-row',
        );
        links?.[firstNewIndex]?.focus();
      },
      { injector: this.injector },
    );
  }

  setListView(view: ListView): void {
    this.listView.set(view);
  }

  removeFilter(filter: ActiveFilter): void {
    switch (filter.type) {
      case 'class':
        this.selectedClasses.update((values) => without(values, filter.value));
        break;
      case 'status':
        this.selectedStatuses.update((values) => without(values, filter.value));
        break;
      case 'habitat':
        this.selectedHabitats.update((values) => without(values, filter.value));
        break;
      case 'wild':
        this.filterType.set('all');
        break;
      case 'length':
        this.lengthFrom.set(null);
        this.lengthTo.set(null);
        break;
      case 'weight':
        this.weightFrom.set(null);
        this.weightTo.set(null);
        break;
    }
  }

  private rangeFilter(
    type: 'length' | 'weight',
    labelKey: 'list.filter.length' | 'list.filter.weight',
    from: number | null,
    to: number | null,
    unit: 'cm' | 'kg',
  ): ActiveFilter | null {
    if (from === null && to === null) return null;
    const label = this.i18n.t(labelKey).replace(/\s*\([^)]*\):?\s*$/, '');
    const params: Record<string, string | number> = { label, unit };
    if (from !== null) params['from'] = from;
    if (to !== null) params['to'] = to;
    const text = this.i18n.t(
      from !== null && to !== null
        ? 'list.chip.between'
        : from !== null
          ? 'list.chip.from'
          : 'list.chip.to',
      params,
    );
    return { id: type, name: label, text, type };
  }

  private inRange(
    min: number | null,
    max: number | null,
    from: number | null,
    to: number | null,
  ): boolean {
    if (from === null && to === null) return true;
    const low = min ?? max;
    const high = max ?? min;
    if (low === null || high === null) return false;
    if (from !== null && high < from) return false;
    return !(to !== null && low > to);
  }

  onDocumentKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (this.filtersOpen()) return;
    if (this.isTypingTarget(event.target)) return;

    if (event.key === '/') {
      event.preventDefault();
      const searchBox = this.searchBox();
      if (!searchBox) return;
      searchBox.focus();
      searchBox.select();
      return;
    }

    if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      this.random.open();
    }
  }

  private isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable) return true;
    return target.closest('[contenteditable="true"], [contenteditable=""]') !== null;
  }

  toggleFavoritesOnly(): void {
    this.favoritesOnly.update((value) => !value);
  }

  toggleFavorite(animal: Animal): void {
    this.favoritesService.toggle(animal.id, animal.commonName);
  }

  toggleCompare(animal: Animal): void {
    this.compare.toggle(animal.id, animal.commonName);
  }

  clearAll(): void {
    this.selectedClasses.set(new Set());
    this.selectedStatuses.set(new Set());
    this.selectedHabitats.set(new Set());
    this.filterType.set('all');
    this.lengthFrom.set(null);
    this.lengthTo.set(null);
    this.weightFrom.set(null);
    this.weightTo.set(null);
    this.favoritesOnly.set(false);
  }

  onSortChange(value: string): void {
    this.sortBy.set(value as SortOption);
  }

  recordOpen(animal: Animal): void {
    this.searchService.record(this.query(), animal.id).subscribe({ error: () => {} });
  }

  selectAnimal(animal: Animal): void {
    this.recordOpen(animal);
    this.router.navigate(['/animals', animal.id]);
  }
}

function without(values: Set<string>, value: string | undefined): Set<string> {
  const next = new Set(values);
  if (value !== undefined) next.delete(value);
  return next;
}
