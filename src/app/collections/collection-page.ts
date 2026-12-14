import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Injector,
  input,
  signal,
} from '@angular/core';
import {
  ActivatedRoute,
  NavigationStart,
  PRIMARY_OUTLET,
  Router,
  RouterLink,
  Scroll,
} from '@angular/router';
import { Title } from '@angular/platform-browser';
import { filter, Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Animal } from '../animal-model/animal.model';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { ScrollPositionService } from '../shared/scroll-position.service';
import { AnimalCard } from '../shared/animal-card/animal-card';
import { formatCount } from '../shared/plural';
import {
  ThemeDefinition,
  themeForSlug,
  tinyMeasureForQuery,
  TINY_MEASURES,
  TinyMeasure,
} from '../home/themes';

@Component({
  selector: 'app-collection-page',
  imports: [RouterLink, AnimalCard],
  templateUrl: './collection-page.html',
  styleUrl: './collection-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionPage {
  protected readonly theme = input.required<string>();
  protected readonly measure = input<string>();
  protected readonly currentTheme = computed(() => themeForSlug(this.theme()));
  protected readonly tinyMeasures = TINY_MEASURES;
  protected readonly selectedMeasure = computed(() => tinyMeasureForQuery(this.measure()));
  protected readonly animals = signal<Animal[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly themeAnimals = computed(() => {
    const theme = this.currentTheme();
    const selector = theme?.slug === 'tiny' ? this.selectedMeasure().selector : theme?.selector;
    return selector ? selector(this.animals()) : [];
  });
  protected readonly podiumAnimals = computed(() =>
    this.currentTheme()?.showRank ? this.themeAnimals().slice(0, 3) : [],
  );
  protected readonly gridAnimals = computed(() =>
    this.currentTheme()?.showRank ? this.themeAnimals().slice(3) : this.themeAnimals(),
  );
  protected readonly countText = computed(() =>
    formatCount(this.themeAnimals().length, { one: 'animal', other: 'animals' }),
  );
  protected readonly browseText = computed(
    () => `Browse all ${formatCount(this.animals().length, { one: 'animal', other: 'animals' })}`,
  );
  private readonly catalog = inject(AnimalCatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly scrollPositions = inject(ScrollPositionService);
  private readonly retryCount = signal(0);
  private readonly returningFromAnimalDetail: boolean;
  private catalogLoaded = false;
  private scrollEventReceived = false;
  private restoredScroll = false;

  constructor() {
    const previousNavigation = this.router.currentNavigation()?.previousNavigation;
    const previousUrl = previousNavigation?.finalUrl ?? previousNavigation?.initialUrl;
    this.returningFromAnimalDetail = previousUrl
      ? this.isAnimalDetailUrl(this.router.serializeUrl(previousUrl))
      : false;

    this.router.events
      .pipe(
        filter((event): event is NavigationStart => event instanceof NavigationStart),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        if (this.isAnimalDetailUrl(event.url)) {
          this.scrollPositions.save(this.scrollKey, window.scrollY);
        }
      });

    this.router.events
      .pipe(
        filter((event): event is Scroll => event instanceof Scroll),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.scrollEventReceived = true;
        this.restoreScrollAfterRouterEvent('scroll');
      });

    effect((onCleanup) => {
      this.retryCount();
      this.loading.set(true);
      this.failed.set(false);
      const request: Subscription = this.catalog.publicAnimals().subscribe({
        next: (animals) => {
          this.animals.set(animals);
          this.loading.set(false);
          this.catalogLoaded = true;
          this.restoreScrollAfterRouterEvent('catalog');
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
      const theme = this.currentTheme();
      const name = theme?.title ?? 'Collection';
      this.title.setTitle(`${name} · Unusual Animals`);
    });
  }

  protected formatMetric(animal: Animal, theme: ThemeDefinition): string {
    const formatter =
      theme.slug === 'tiny' ? this.selectedMeasure().formatMetric : theme.formatMetric;
    return formatter(animal);
  }

  protected intro(theme: ThemeDefinition): string {
    return theme.slug === 'tiny' ? this.selectedMeasure().intro : theme.intro;
  }

  protected selectMeasure(measure: TinyMeasure['queryValue']): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { measure: measure === 'length' ? null : measure },
      queryParamsHandling: 'merge',
      preserveFragment: true,
    });
  }

  protected onMeasureKeydown(event: KeyboardEvent): void {
    const direction =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (!direction) return;

    const group = event.currentTarget as HTMLElement;
    const buttons = Array.from(
      group.querySelectorAll<HTMLButtonElement>('.collection-measure-button'),
    );
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    if (index < 0 || buttons.length === 0) return;

    event.preventDefault();
    const nextIndex = (index + direction + buttons.length) % buttons.length;
    buttons[nextIndex].focus();
    this.selectMeasure(this.tinyMeasures[nextIndex].queryValue);
  }

  protected retry(): void {
    this.retryCount.update((count) => count + 1);
  }

  private get scrollKey(): string {
    return `collection:${this.theme()}`;
  }

  private isAnimalDetailUrl(url: string): boolean {
    const segments =
      this.router
        .parseUrl(url)
        .root.children[PRIMARY_OUTLET]?.segments.map((segment) => segment.path) ?? [];
    return segments.length === 2 && segments[0] === 'animals' && /^\d+$/.test(segments[1]);
  }

  private restoreScrollAfterRouterEvent(trigger: 'catalog' | 'scroll'): void {
    if (!this.catalogLoaded || !this.scrollEventReceived || this.restoredScroll) return;
    this.restoredScroll = true;
    const savedPosition = this.returningFromAnimalDetail
      ? this.scrollPositions.restore(this.scrollKey)
      : null;
    if (savedPosition === null) return;
    const restore = () => window.requestAnimationFrame(() => window.scrollTo(0, savedPosition));
    if (trigger === 'catalog') afterNextRender(restore, { injector: this.injector });
    else restore();
  }
}
