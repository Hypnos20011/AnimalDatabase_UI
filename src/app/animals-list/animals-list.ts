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
import { AnimalListState, SortOption } from './animal-list-state';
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
import { iucnLabel, iucnRank, isKnownIucnStatus } from '../shared/iucn';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FavoritesService } from './favorites.service';
import { CompareService } from '../compare/compare.service';
import { RandomAnimalService } from '../shared/random-animal.service';
import { AdminKeyService } from '../admin/admin-key.service';
import { animalStatusLabel, isPublicAnimal } from '../shared/animal-status';
import { convertUnit } from '../shared/unit-conversion';
import {
  listQueryParamsEqual,
  parseListQueryParams,
  serializeListQueryParams,
} from './list-query-params';
import { AnimalSearchBox } from '../shared/animal-search-box/animal-search-box';
import { AnimalCard } from '../shared/animal-card/animal-card';
import { ListFiltersDialog } from './list-filters-dialog';
import { ListCompareTray } from './list-compare-tray';
import { displayLabel } from '../shared/display-labels';
import { formatCount } from '../shared/plural';
import { rangeAreaLabel } from '../shared/range-areas';

const PAGE_SIZE = 36;
const resultSignatures = new WeakMap<AnimalListState, string>();

interface AnimalListTile {
  animal: Animal;
  subtitle: string | null;
  badge: string;
  badgeStatus: string;
  line: string;
  reviewStatus: string | null;
}

interface ActiveFilter {
  id: string;
  name: string;
  text: string;
  type: 'class' | 'status' | 'habitat' | 'range' | 'length' | 'weight';
  value?: string;
}

@Component({
  selector: 'app-animals-list',
  imports: [CommonModule, AnimalSearchBox, AnimalCard, ListFiltersDialog, ListCompareTray],
  templateUrl: './animals-list.html',
  styleUrls: ['./animals-list.css', './animals-list-layout.css'],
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
  selectedRangeAreas = this.state.selectedRangeAreas;
  lengthFrom = this.state.lengthFrom;
  lengthTo = this.state.lengthTo;
  weightFrom = this.state.weightFrom;
  weightTo = this.state.weightTo;
  sortBy = this.state.sortBy;
  favoritesOnly = this.state.favoritesOnly;
  visibleCount = this.state.visibleCount;
  filtersOpen = signal(false);
  private retryCount = signal(0);

  readonly sortOptions: { value: SortOption; label: string }[] = [
    { value: 'relevance', label: 'Best match' },
    { value: 'name-asc', label: 'Name (A to Z)' },
    { value: 'name-desc', label: 'Name (Z to A)' },
    { value: 'length-desc', label: 'Longest first' },
    { value: 'length-asc', label: 'Shortest first' },
    { value: 'weight-desc', label: 'Heaviest first' },
    { value: 'weight-asc', label: 'Lightest first' },
    { value: 'newest', label: 'Newest first' },
  ];
  favoriteIds = this.favoritesService.ids;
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
  private writingQueryParams = false;
  private queryWriteId = 0;
  readonly skeletons = Array.from({ length: 8 }, (_, index) => index);

  statusCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const animal of this.animals()) {
      if (isKnownIucnStatus(animal.iucnStatus)) {
        const status = animal.iucnStatus.trim().toLowerCase();
        counts.set(status, (counts.get(status) ?? 0) + 1);
      }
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

  rangeAreaCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const animal of this.animals()) {
      for (const area of animal.rangeAreas ?? []) {
        const id = area.trim().toLowerCase();
        if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    return counts;
  });

  activeFilterCount = computed(
    () =>
      this.selectedClasses().size +
      Array.from(this.selectedStatuses()).filter(isKnownIucnStatus).length +
      (this.lengthFrom() !== null || this.lengthTo() !== null ? 1 : 0) +
      (this.weightFrom() !== null || this.weightTo() !== null ? 1 : 0) +
      this.selectedHabitats().size +
      this.selectedRangeAreas().size +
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
      if (isKnownIucnStatus(a.iucnStatus)) set.add(a.iucnStatus.trim().toLowerCase());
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

  availableRangeAreas = computed(() => {
    const set = new Set<string>();
    for (const animal of this.animals()) {
      for (const area of animal.rangeAreas ?? []) {
        const id = area.trim().toLowerCase();
        if (id) set.add(id);
      }
    }
    return Array.from(set).sort();
  });

  filteredAnimals = computed(() => {
    const hasQuery = normalizeText(this.query()).length > 0;
    const matches = this.searchMatches();
    const classes = this.selectedClasses();
    const statuses = new Set(
      Array.from(this.selectedStatuses())
        .filter(isKnownIucnStatus)
        .map((status) => status.trim().toLowerCase()),
    );
    const habitats = this.selectedHabitats();
    const rangeAreas = this.selectedRangeAreas();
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

      if (
        rangeAreas.size > 0 &&
        !(animal.rangeAreas ?? []).some((area) => rangeAreas.has(area.trim().toLowerCase()))
      ) {
        return false;
      }

      const status = animal.iucnStatus?.trim().toLowerCase();
      if (statuses.size > 0 && (!isKnownIucnStatus(status) || !statuses.has(status))) {
        return false;
      }

      if (!this.inRange(animal.lengthMmMin, animal.lengthMmMax, lengthFrom, lengthTo)) {
        return false;
      }

      if (!this.inRange(animal.weightGramsMin, animal.weightGramsMax, weightFrom, weightTo)) {
        return false;
      }

      return true;
    });
  });

  sortedAnimals = computed(() => {
    const sort = this.sortBy();
    const list = [...this.filteredAnimals()];
    const byName = (a: Animal, b: Animal) => a.commonName.localeCompare(b.commonName, 'en');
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
    const unlocked = this.admin.unlocked();
    return this.visibleAnimals().map((animal) => {
      const status = animal.iucnStatus;
      const statusLabel = iucnLabel(status);
      const reviewStatus = unlocked ? animalStatusLabel(animal.status) : null;
      const hint = matchHint(matches.get(animal.id));
      return {
        animal,
        subtitle: animal.scientificName,
        badge: statusLabel ? displayLabel('iucn', statusLabel) : '',
        badgeStatus: statusLabel || 'unknown',
        line: hint
          ? hint
          : animal.taxonomicClass
            ? displayLabel('class', animal.taxonomicClass)
            : '',
        reviewStatus,
      };
    });
  });
  activeFilters = computed<ActiveFilter[]>(() => {
    const filters: ActiveFilter[] = [];
    for (const value of this.selectedClasses()) {
      const text = displayLabel('class', value);
      filters.push({ id: `class:${value}`, name: text, text, type: 'class', value });
    }
    for (const value of this.selectedStatuses()) {
      if (!isKnownIucnStatus(value)) continue;
      const text = displayLabel('iucn', value);
      filters.push({ id: `status:${value}`, name: text, text, type: 'status', value });
    }
    for (const value of this.selectedHabitats()) {
      const text = displayLabel('habitat', value);
      filters.push({ id: `habitat:${value}`, name: text, text, type: 'habitat', value });
    }
    for (const value of this.selectedRangeAreas()) {
      const text = rangeAreaLabel(value);
      filters.push({ id: `range:${value}`, name: text, text, type: 'range', value });
    }
    const length = this.rangeFilter('length', 'Length', this.lengthFrom(), this.lengthTo(), 'cm');
    const weight = this.rangeFilter('weight', 'Weight', this.weightFrom(), this.weightTo(), 'kg');
    if (length) filters.push(length);
    if (weight) filters.push(weight);
    return filters;
  });
  countText = computed(() =>
    formatCount(this.filteredAnimals().length, { one: 'animal', other: 'animals' }),
  );
  showingText = computed(
    () => `Showing ${this.visibleAnimals().length} of ${this.sortedAnimals().length}`,
  );
  isQueryOnly = computed(
    () => normalizeText(this.query()).length > 0 && this.activeFilterCount() === 0,
  );

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      if (this.writingQueryParams) return;
      const filters = parseListQueryParams(params);
      if (!filters) return;
      if (
        listQueryParamsEqual(
          serializeListQueryParams({
            query: this.query(),
            classes: this.selectedClasses(),
            habitats: this.selectedHabitats(),
            statuses: this.selectedStatuses(),
            ranges: this.selectedRangeAreas(),
            favoritesOnly: this.favoritesOnly(),
            sortBy: this.sortBy(),
            lengthFrom: this.lengthFrom(),
            lengthTo: this.lengthTo(),
            weightFrom: this.weightFrom(),
            weightTo: this.weightTo(),
          }),
          params,
        )
      ) {
        return;
      }

      this.state.visibleCount.set(PAGE_SIZE);
      this.query.set('');
      this.clearAll();
      this.sortBy.set('relevance');
      if (filters.query !== undefined) this.query.set(filters.query);
      if (filters.classes) this.selectedClasses.set(new Set(filters.classes));
      if (filters.habitats) this.selectedHabitats.set(new Set(filters.habitats));
      if (filters.ranges) this.selectedRangeAreas.set(new Set(filters.ranges));
      if (filters.statuses) {
        this.selectedStatuses.set(
          new Set(
            filters.statuses.filter(isKnownIucnStatus).map((status) => status.trim().toLowerCase()),
          ),
        );
      }
      if (filters.favoritesOnly) this.favoritesOnly.set(true);
      if (filters.sortBy) this.sortBy.set(filters.sortBy);
      if (filters.lengthFrom !== undefined) this.lengthFrom.set(filters.lengthFrom);
      if (filters.lengthTo !== undefined) this.lengthTo.set(filters.lengthTo);
      if (filters.weightFrom !== undefined) this.weightFrom.set(filters.weightFrom);
      if (filters.weightTo !== undefined) this.weightTo.set(filters.weightTo);
      this.state.scrollY.set(0);
    });
    effect(() => {
      const queryParams = serializeListQueryParams({
        query: this.query(),
        classes: this.selectedClasses(),
        habitats: this.selectedHabitats(),
        statuses: this.selectedStatuses(),
        ranges: this.selectedRangeAreas(),
        favoritesOnly: this.favoritesOnly(),
        sortBy: this.sortBy(),
        lengthFrom: this.lengthFrom(),
        lengthTo: this.lengthTo(),
        weightFrom: this.weightFrom(),
        weightTo: this.weightTo(),
      });
      untracked(() => {
        if (listQueryParamsEqual(queryParams, this.route.snapshot.queryParamMap)) return;
        const writeId = ++this.queryWriteId;
        this.writingQueryParams = true;
        this.skipNextScrollCapture = true;
        void this.router.navigate([], { queryParams, replaceUrl: true }).then(
          () => this.finishQueryWrite(writeId),
          () => this.finishQueryWrite(writeId),
        );
      });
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
        [...this.selectedRangeAreas()].sort(),
        this.lengthFrom(),
        this.lengthTo(),
        this.weightFrom(),
        this.weightTo(),
        this.favoritesOnly(),
        this.favoritesOnly() ? [...this.favoriteIds()].sort((a, b) => a - b) : [],
        this.sortBy(),
        this.admin.key(),
      ]);
      const previous = resultSignatures.get(this.state);
      resultSignatures.set(this.state, signature);
      if (previous !== undefined && previous !== signature) this.state.visibleCount.set(PAGE_SIZE);
    });
    effect(() => {
      const key = this.admin.key();
      this.retryCount();
      untracked(() => {
        if (key === null) this.loadedAnimals.update((animals) => animals.filter(isPublicAnimal));
        this.loadAnimals(key);
      });
    });
  }

  private loadAnimals(key: string | null): void {
    this.animalsRequest?.unsubscribe();
    this.error.set(false);
    this.loading.set(true);
    this.animalsRequest = this.animalService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          if (this.admin.key() !== key) return;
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
          if (this.admin.key() !== key) return;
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
          '.list-tile app-animal-card a.animal-card',
        );
        links?.[firstNewIndex]?.focus();
      },
      { injector: this.injector },
    );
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
      case 'range':
        this.selectedRangeAreas.update((values) => without(values, filter.value));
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
    label: 'Length' | 'Weight',
    from: number | null,
    to: number | null,
    unit: 'cm' | 'kg',
  ): ActiveFilter | null {
    if (from === null && to === null) return null;
    const text =
      from !== null && to !== null
        ? `${label} ${from}–${to} ${unit}`
        : from !== null
          ? `${label} at least ${from} ${unit}`
          : `${label} at most ${to} ${unit}`;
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

  clearAll(): void {
    this.selectedClasses.set(new Set());
    this.selectedStatuses.set(new Set());
    this.selectedHabitats.set(new Set());
    this.selectedRangeAreas.set(new Set());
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

  private finishQueryWrite(writeId: number): void {
    if (writeId !== this.queryWriteId) return;
    this.writingQueryParams = false;
    this.skipNextScrollCapture = false;
  }
}

function without(values: Set<string>, value: string | undefined): Set<string> {
  const next = new Set(values);
  if (value !== undefined) next.delete(value);
  return next;
}
