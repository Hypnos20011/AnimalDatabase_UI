import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Animal } from '../../animal-model/animal.model';
import { photoSource } from '../photo-source';
import { photoObjectPosition } from '../photo-focus';

@Component({
  selector: 'app-animal-row',
  imports: [RouterLink],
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
  readonly imageFailed = signal(false);
  private readonly fallbackImage = signal(false);
  protected readonly imageSource = computed(() => {
    const animal = this.animal();
    return photoSource(animal.thumbnailUrl, this.fallbackImage() ? null : animal.thumbnail);
  });

  protected imageObjectPosition(): string {
    const animal = this.animal();
    return photoObjectPosition(animal.thumbnailFocusX, animal.thumbnailFocusY, '50% 22%');
  }

  protected onImageError(): void {
    if (this.imageSource()?.selfHosted) this.fallbackImage.set(true);
    else this.imageFailed.set(true);
  }
}
