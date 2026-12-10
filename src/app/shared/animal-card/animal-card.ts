import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PhotoMedia, photoSource } from '../photo-source';
import { photoObjectPosition } from '../photo-focus';

const PORTRAIT_ASPECT_RATIO = 0.85;
const WIDE_ASPECT_RATIO = 1.7;

export interface AnimalCardAnimal {
  id: number;
  commonName: string;
  thumbnailUrl: string | null;
  thumbnailFocusX?: number | null;
  thumbnailFocusY?: number | null;
  thumbnail?: PhotoMedia | null;
  scientificName?: string | null;
}

export type AnimalCardSize = 'hero' | 'side' | 'row' | 'podium-first' | 'podium';

@Component({
  selector: 'app-animal-card',
  imports: [RouterLink],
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
  protected imageObjectPosition(): string {
    const animal = this.animal();
    return photoObjectPosition(animal.thumbnailFocusX, animal.thumbnailFocusY, '50% 22%');
  }
  protected readonly showImage = computed(
    () => !!this.imageSource() && this.failedUrl() !== this.animal().thumbnailUrl?.trim(),
  );
  protected readonly loadedImage = signal<{ url: string; aspectRatio: number } | null>(null);
  protected readonly containedImage = computed(() => {
    const image = this.loadedImage();
    const aspectRatio = image?.aspectRatio;
    return (
      this.showImage() &&
      image?.url === this.imageUrl() &&
      aspectRatio !== undefined &&
      (aspectRatio < PORTRAIT_ASPECT_RATIO || aspectRatio > WIDE_ASPECT_RATIO)
    );
  });
  protected readonly portraitHero = computed(
    () =>
      this.size() === 'hero' &&
      this.containedImage() &&
      (this.loadedImage()?.aspectRatio ?? 0) < PORTRAIT_ASPECT_RATIO,
  );
  protected onImageLoad(event: Event): void {
    const image = event.target as HTMLImageElement;
    const url = this.imageUrl();
    if (!url || image.naturalWidth === 0 || image.naturalHeight === 0) return;
    this.loadedImage.set({ url, aspectRatio: image.naturalWidth / image.naturalHeight });
  }

  protected onImageError(): void {
    const source = this.imageSource();
    const url = this.animal().thumbnailUrl?.trim() ?? '';
    if (!source || !url) return;
    if (source.selfHosted) {
      this.fallbackUrl.set(url);
      this.loadedImage.set(null);
      return;
    }
    this.failedUrl.set(url);
  }
}
