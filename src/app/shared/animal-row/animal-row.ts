import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Animal } from '../../animal-model/animal.model';
import { photoSource } from '../photo-source';
import { photoObjectPosition } from '../photo-focus';
import { shouldShowScientificName } from '../scientific-name';
import { NoPhotoPlaceholder } from '../no-photo-placeholder/no-photo-placeholder';

@Component({
  selector: 'app-animal-row',
  imports: [RouterLink, NoPhotoPlaceholder],
  templateUrl: './animal-row.html',
  styleUrl: './animal-row.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnimalRow {
  readonly animal = input.required<Animal>();
  readonly rank = input<number | null>(null);
  readonly stat = input('');
  readonly statStatus = input<string | null>(null);
  readonly subtitle = input<string | null>(null);
  readonly line = input('');
  readonly inlineStat = input(false);
  readonly showScientificName = input(true);
  readonly imageFailed = signal(false);
  protected readonly displaySubtitle = computed(() => {
    if (!this.showScientificName()) return null;
    const subtitle = this.subtitle() || this.animal().scientificName;
    return shouldShowScientificName(this.animal().commonName, subtitle) ? subtitle : null;
  });
  private readonly fallbackImage = signal(false);
  protected readonly imageSource = computed(() => {
    const animal = this.animal();
    return photoSource(animal.thumbnailUrl, this.fallbackImage() ? null : animal.thumbnail);
  });

  protected isScientificTitle(): boolean {
    const scientificName = this.animal().scientificName?.trim();
    return !!scientificName && !shouldShowScientificName(this.animal().commonName, scientificName);
  }

  protected collectionNameClass(): string {
    return this.isScientificTitle() ? 'collection-name is-scientific-title' : 'collection-name';
  }

  protected imageObjectPosition(): string {
    const animal = this.animal();
    return photoObjectPosition(animal.thumbnailFocusX, animal.thumbnailFocusY, '50% 22%');
  }

  protected onImageError(): void {
    if (this.imageSource()?.selfHosted) this.fallbackImage.set(true);
    else this.imageFailed.set(true);
  }
}
