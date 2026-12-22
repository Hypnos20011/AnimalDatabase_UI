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
import { Subscription } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { formatCount } from '../shared/plural';
import { HomeChipSection } from '../home/chip-section';
import { classCounts, habitatCounts } from '../home/home-data';

@Component({
  selector: 'app-browse-page',
  imports: [RouterLink, HomeChipSection],
  templateUrl: './browse-page.html',
  styleUrl: './browse-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrowsePage {
  readonly browse = input.required<'kinds' | 'habitats'>();
  protected readonly animals = signal<Animal[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly title = computed(() => (this.browse() === 'kinds' ? 'Kinds' : 'Habitats'));
  protected readonly intro = computed(() =>
    this.browse() === 'kinds'
      ? 'Choose a kind to see those animals.'
      : 'Choose a habitat to see those animals.',
  );
  protected readonly group = computed(() => (this.browse() === 'kinds' ? 'class' : 'habitat'));
  protected readonly counts = computed(() =>
    this.browse() === 'kinds' ? classCounts(this.animals()) : habitatCounts(this.animals()),
  );
  protected readonly countText = computed(() =>
    formatCount(this.counts().length, {
      one: this.browse() === 'kinds' ? 'kind' : 'habitat',
      other: this.browse() === 'kinds' ? 'kinds' : 'habitats',
    }),
  );
  protected readonly browseText = computed(
    () => `Browse all ${formatCount(this.animals().length, { one: 'animal', other: 'animals' })}`,
  );
  private readonly catalog = inject(AnimalCatalogService);
  private readonly retryCount = signal(0);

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
  }

  protected retry(): void {
    this.retryCount.update((count) => count + 1);
  }
}
