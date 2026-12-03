import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../i18n/language.service';
import { wikimediaSrcset } from '../wikimedia-image';

export interface AnimalCardAnimal {
  id: number;
  commonName: string;
  thumbnailUrl: string | null;
  scientificName?: string | null;
}

export type AnimalCardSize = 'hero' | 'side' | 'row';

@Component({
  selector: 'app-animal-card',
  imports: [RouterLink],
  templateUrl: './animal-card.html',
  styleUrl: './animal-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnimalCard {
  protected readonly i18n = inject(LanguageService);
  readonly animal = input.required<AnimalCardAnimal>();
  readonly line = input('');
  readonly badge = input<string | null>(null);
  readonly badgeStatus = input<string | null>(null);
  readonly rank = input<number | null>(null);
  readonly size = input<AnimalCardSize>('row');
  readonly kicker = input<string | null>(null);
  readonly readMore = input<string | null>(null);

  protected readonly failedUrl = signal<string | null>(null);
  protected readonly imageUrl = computed(() => this.animal().thumbnailUrl?.trim() || null);
  protected readonly showImage = computed(
    () => !!this.imageUrl() && this.failedUrl() !== this.imageUrl(),
  );
  protected readonly loadedImage = signal<{ url: string; portrait: boolean } | null>(null);
  protected readonly portraitHero = computed(
    () =>
      this.size() === 'hero' &&
      this.showImage() &&
      this.loadedImage()?.url === this.imageUrl() &&
      this.loadedImage()?.portrait === true,
  );
  protected readonly imageSrcset = computed(() => wikimediaSrcset(this.imageUrl()));

  protected onImageLoad(event: Event): void {
    const image = event.target as HTMLImageElement;
    const url = this.imageUrl();
    if (!url || image.naturalHeight === 0) return;
    this.loadedImage.set({ url, portrait: image.naturalWidth / image.naturalHeight < 0.85 });
  }
}
