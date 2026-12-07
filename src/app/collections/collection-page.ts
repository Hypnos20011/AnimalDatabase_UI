import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { AnimalRow } from '../shared/animal-row/animal-row';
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
  imports: [RouterLink, AnimalRow],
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
  private readonly retryCount = signal(0);
  private readonly failedImages = signal<Set<number>>(new Set());

  constructor() {
    effect((onCleanup) => {
      this.retryCount();
      this.loading.set(true);
      this.failed.set(false);
      const request: Subscription = this.catalog.publicAnimals().subscribe({
        next: (animals) => {
          this.animals.set(animals);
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

  protected status(animal: Animal, theme: ThemeDefinition): string | null {
    return theme.metric === 'status' ? animal.iucnStatus : null;
  }

  protected hasRank(theme: ThemeDefinition): boolean {
    return theme.showRank;
  }

  protected imageFailed(id: number): boolean {
    return this.failedImages().has(id);
  }

  protected onImageError(id: number): void {
    this.failedImages.update((ids) => new Set(ids).add(id));
  }

  protected retry(): void {
    this.retryCount.update((count) => count + 1);
  }
}
