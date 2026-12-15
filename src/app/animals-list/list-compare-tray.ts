import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Animal } from '../animal-model/animal.model';
import { CompareService } from '../compare/compare.service';
import { PhotoSource, photoSource } from '../shared/photo-source';
import { photoObjectPosition } from '../shared/photo-focus';
import { NoPhotoPlaceholder } from '../shared/no-photo-placeholder/no-photo-placeholder';

@Component({
  selector: 'app-list-compare-tray',
  imports: [RouterLink, NoPhotoPlaceholder],
  templateUrl: './list-compare-tray.html',
  styleUrl: './list-compare-tray.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListCompareTray {
  readonly items = input.required<Animal[]>();
  protected readonly compare = inject(CompareService);
  protected readonly canCompare = computed(
    () => this.compare.ready() && this.items().length === this.compare.count(),
  );
  private readonly fallbackPhotoIds = signal<Set<number>>(new Set());
  private readonly failedPhotoIds = signal<Set<number>>(new Set());

  protected removeLabel(animal: Animal): string {
    return `Remove ${animal.commonName} from compare`;
  }

  protected photoSourceFor(animal: Animal): PhotoSource | null {
    if (this.failedPhotoIds().has(animal.id)) return null;
    const media = this.fallbackPhotoIds().has(animal.id) ? null : animal.thumbnail;
    return photoSource(animal.thumbnailUrl, media);
  }

  protected thumbnailPosition(animal: Animal): string {
    return photoObjectPosition(animal.thumbnailFocusX, animal.thumbnailFocusY, '50% 50%');
  }

  protected onPhotoError(animal: Animal): void {
    if (this.photoSourceFor(animal)?.selfHosted) {
      this.fallbackPhotoIds.update((ids) => new Set(ids).add(animal.id));
    } else {
      this.failedPhotoIds.update((ids) => new Set(ids).add(animal.id));
    }
  }
}
