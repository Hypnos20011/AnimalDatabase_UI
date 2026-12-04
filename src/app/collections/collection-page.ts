import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { LanguageService } from '../shared/i18n/language.service';
import { ThemeDefinition, themeForSlug } from '../home/themes';

@Component({
  selector: 'app-collection-page',
  imports: [RouterLink],
  templateUrl: './collection-page.html',
  styleUrl: './collection-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionPage {
  protected readonly i18n = inject(LanguageService);
  protected readonly theme = input.required<string>();
  protected readonly currentTheme = computed(() => themeForSlug(this.theme()));
  protected readonly animals = signal<Animal[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly themeAnimals = computed(() => {
    const theme = this.currentTheme();
    return theme ? theme.selector(this.animals(), this.i18n.language()) : [];
  });
  protected readonly countText = computed(() =>
    this.i18n.tPlural('collection.count', this.themeAnimals().length),
  );
  protected readonly browseText = computed(() =>
    this.i18n.tPlural('home.browseAll', this.animals().length),
  );
  private readonly catalog = inject(AnimalCatalogService);
  private readonly title = inject(Title);
  private readonly retryCount = signal(0);
  private readonly failedImages = signal<Set<number>>(new Set());

  constructor() {
    effect((onCleanup) => {
      const language = this.i18n.language();
      this.retryCount();
      this.loading.set(true);
      this.failed.set(false);
      const request: Subscription = this.catalog.publicAnimals(language).subscribe({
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
      const name = theme ? this.i18n.t(theme.titleKey) : 'Collection';
      this.title.setTitle(this.i18n.t('collection.title', { name }));
    });
  }

  protected formatMetric(animal: Animal, theme: ThemeDefinition): string {
    return theme.formatMetric(animal, this.i18n);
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
