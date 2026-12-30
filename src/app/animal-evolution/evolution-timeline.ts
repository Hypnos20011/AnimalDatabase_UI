import { Component, effect, input, signal } from '@angular/core';
import { AnimalImage } from '../animal-model/animal-image.model';
import { ImageCredit } from '../shared/image-credit/image-credit';
import { photoSource } from '../shared/photo-source';
import { EvolutionStop } from './animal-evolution.model';

interface TimelinePicture {
  src: string;
  srcset: string | null;
  fit: 'contain' | 'cover';
  background: string;
  kind: string;
  attribution: string | null;
  sourcePageUrl: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
}

@Component({
  selector: 'app-evolution-timeline',
  imports: [ImageCredit],
  templateUrl: './evolution-timeline.html',
  styleUrls: ['./evolution-timeline.css', './evolution-timeline-responsive.css'],
})
export class EvolutionTimeline {
  stops = input.required<EvolutionStop[]>();
  dated = input.required<boolean>();
  firstImage = input.required<AnimalImage | null>();
  protected selectedIndex = signal(0);
  private failedPictureIndexes = signal<Set<number>>(new Set());

  constructor() {
    effect(() => {
      this.stops();
      this.dated();
      this.firstImage();
      this.selectedIndex.set(0);
      this.failedPictureIndexes.set(new Set());
    });
  }

  protected selectedStop(): EvolutionStop | null {
    return this.stops()[this.selectedIndex()] ?? null;
  }

  protected selectStop(index: number): void {
    if (index >= 0 && index < this.stops().length) this.selectedIndex.set(index);
  }

  protected pictureFor(stop: EvolutionStop, index: number): TimelinePicture | null {
    if (this.failedPictureIndexes().has(index)) return null;

    let picture: TimelinePicture | null = null;
    if (stop.isToday) {
      const image = this.firstImage();
      if (image) {
        const source = photoSource(image.url, image.media);
        if (source) {
          picture = {
            src: source.src,
            srcset: source.srcset,
            fit: 'cover',
            background: '',
            kind: image.kind,
            attribution: image.attribution,
            sourcePageUrl: image.sourcePageUrl,
            licenseName: image.licenseName,
            licenseUrl: image.licenseUrl,
          };
        }
      }
    } else if (stop.picture) {
      picture = { ...stop.picture, srcset: null };
    }

    if (!picture || (!picture.attribution?.trim() && !picture.licenseName?.trim())) return null;
    return picture;
  }

  protected onPictureError(index: number): void {
    this.failedPictureIndexes.update((indexes) => new Set(indexes).add(index));
  }
}
