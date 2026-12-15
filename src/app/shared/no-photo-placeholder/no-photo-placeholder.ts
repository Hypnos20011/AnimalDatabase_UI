import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type NoPhotoPlaceholderSize = 'large' | 'card' | 'thumb';

type Silhouette = 'bird' | 'mammal' | 'reptile' | 'amphibian' | 'fish' | 'invertebrate' | 'generic';

@Component({
  selector: 'app-no-photo-placeholder',
  templateUrl: './no-photo-placeholder.html',
  styleUrl: './no-photo-placeholder.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoPhotoPlaceholder {
  readonly taxonomicClass = input<string | null | undefined>(null);
  readonly size = input<NoPhotoPlaceholderSize>('thumb');
  protected readonly shape = computed<Silhouette>(() => {
    const taxonomicClass = this.taxonomicClass()?.trim().toLowerCase();
    return taxonomicClass === 'bird' ||
      taxonomicClass === 'mammal' ||
      taxonomicClass === 'reptile' ||
      taxonomicClass === 'amphibian' ||
      taxonomicClass === 'fish' ||
      taxonomicClass === 'invertebrate'
      ? taxonomicClass
      : 'generic';
  });
}