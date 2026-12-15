import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PhotoMedia, photoSource } from '../photo-source';
import { photoObjectPosition } from '../photo-focus';
import { shouldShowScientificName } from '../scientific-name';
import { NoPhotoPlaceholder } from '../no-photo-placeholder/no-photo-placeholder';

export interface AnimalCardAnimal {
  id: number;
  commonName: string;
  thumbnailUrl: string | null;
  thumbnailFocusX?: number | null;
  thumbnailFocusY?: number | null;
  thumbnail?: PhotoMedia | null;
  scientificName?: string | null;
  taxonomicClass?: string | null;
}

export type AnimalCardSize = 'hero' | 'side' | 'row' | 'podium-first' | 'podium';

@Component({
  selector: 'app-animal-card',
  imports: [RouterLink, NoPhotoPlaceholder],
  templateUrl: './animal-card.html',
  styleUrls: ['./animal-card.css', './animal-card-variants.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnimalCard {
  readonly animal = input.required<AnimalCardAnimal>();
  readonly line = input('');
  readonly badge = input<string | null>(null);
  readonly badgeStatus = input<string | null>(null);
  readonly rank = input<number | null>(null);
  readonly size = input<AnimalCardSize>('row');
  readonly showPhoto = input(true);
  readonly stat = input('');
  readonly priority = input(false);
  readonly subtitle = input<string | null>(null);
  readonly rankedGrid = input(false);
  readonly lift = input(true);
  readonly kicker = input<string | null>(null);
  readonly readMore = input<string | null>(null);

  protected readonly failedUrl = signal<string | null>(null);
  protected readonly fallbackUrl = signal<string | null>(null);
  protected readonly imageSizes = computed(() => {
    const size = this.size();
    if (size === 'hero') return '(max-width: 700px) 100vw, 66vw';
    if (size === 'podium-first') return '(max-width: 700px) 100vw, 40vw';
    if (size === 'podium') return '(max-width: 700px) 100vw, 30vw';
    return '320px';
  });
  protected readonly imageSource = computed(() => {
    const animal = this.animal();
    const url = animal.thumbnailUrl?.trim() ?? '';
    return photoSource(url, this.fallbackUrl() === url ? null : animal.thumbnail);
  });
  protected readonly imageUrl = computed(() => this.imageSource()?.src ?? null);
  protected readonly displaySubtitle = computed(() => {
    const subtitle = this.subtitle();
    return shouldShowScientificName(this.animal().commonName, subtitle) ? subtitle : null;
  });
  protected readonly showImage = computed(
    () => !!this.imageSource() && this.failedUrl() !== this.animal().thumbnailUrl?.trim(),
  );

  protected imageObjectPosition(): string {
    const animal = this.animal();
    return photoObjectPosition(animal.thumbnailFocusX, animal.thumbnailFocusY, '50% 30%');
  }

  protected showHeroScientificName(): boolean {
    return (
      this.size() === 'hero' &&
      shouldShowScientificName(this.animal().commonName, this.animal().scientificName)
    );
  }

  protected isScientificTitle(): boolean {
    const scientificName = this.animal().scientificName?.trim();
    return !!scientificName && !shouldShowScientificName(this.animal().commonName, scientificName);
  }

  protected cardNameClass(): string {
    return this.isScientificTitle() ? 'card-name is-scientific-title' : 'card-name';
  }

  protected onImageError(): void {
    const source = this.imageSource();
    const url = this.animal().thumbnailUrl?.trim() ?? '';
    if (!source || !url) return;
    if (source.selfHosted) {
      this.fallbackUrl.set(url);
      return;
    }
    this.failedUrl.set(url);
  }
}
