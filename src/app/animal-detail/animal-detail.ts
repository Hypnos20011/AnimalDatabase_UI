import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Meta, Title } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { BackToOriginService } from '../shared/back-to-origin.service';
import { AnimalImage } from '../animal-model/animal-image.model';
import { formatMeasurementRange, MeasurementKind } from '../shared/unit-conversion';
import { ConfirmDialog } from '../shared/confirm-dialog/confirm-dialog';
import { sameName } from '../shared/wikimedia-image';
import { photoSource, PhotoSource } from '../shared/photo-source';
import { AdminKeyService } from '../admin/admin-key.service';
import { displayLabel } from '../shared/display-labels';
import { RecentlyViewedService } from '../animals-list/recently-viewed.service';
import { FavoritesService } from '../animals-list/favorites.service';
import { splitProfile } from '../shared/profile';
import { heightMeasurementLabel, isMeasurementVisibleForClass } from '../shared/measurement-fields';
import { CompareService } from '../compare/compare.service';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { animalStatusLabel, isPublicAnimal } from '../shared/animal-status';
import { ImageLightbox } from '../shared/image-lightbox/image-lightbox';
import { SimilarAnimals } from './similar-animals/similar-animals';
import { HorizontalWheelScroll } from '../shared/horizontal-wheel-scroll.directive';
import { ImageCredit } from '../shared/image-credit/image-credit';
import { isKnownIucnStatus } from '../shared/iucn';
import { photoObjectPosition } from '../shared/photo-focus';
import { shouldShowScientificName } from '../shared/scientific-name';
import { rangeSentence } from '../shared/range-sentence';
import { NoPhotoPlaceholder } from '../shared/no-photo-placeholder/no-photo-placeholder';
import { animalPageMeta, applyPageMeta, resetPageMeta } from '../shared/page-meta';
import { rangeAreaLabel } from '../shared/range-areas';

export const SHARE_STATUS_MS = 3000;

const COLLECTION_TITLES: Record<string, string> = {
  'at-risk': 'Most at risk',
  tiny: 'Tiny ones',
  longest: 'Living the longest',
};

@Component({
  selector: 'app-animal-detail',
  imports: [
    CommonModule,
    RouterLink,
    ConfirmDialog,
    ImageLightbox,
    SimilarAnimals,
    HorizontalWheelScroll,
    ImageCredit,
    NoPhotoPlaceholder,
  ],
  templateUrl: './animal-detail.html',
  styleUrls: ['./animal-detail.css', './animal-detail-interactions.css'],
})
export class AnimalDetail {
  id = input.required<string>();
  animal = signal<Animal | null>(null);
  statusLabel = computed(() => animalStatusLabel(this.animal()?.status));
  loading = signal(true);
  loadFailed = signal(false);
  images = signal<AnimalImage[]>([]);
  galleryCounter = computed(() => `${this.galleryPosition()} / ${this.galleryImages().length}`);
  galleryPositionLabel = computed(
    () => `Photo ${this.galleryPosition()} of ${this.galleryImages().length}`,
  );
  heroFailed = signal(false);
  favoriteLabel = computed(() => {
    const name = this.animal()?.commonName ?? '';
    return this.isFavorite() ? `Remove ${name} from favorites` : `Add ${name} to favorites`;
  });
  compareLabel = computed(() => {
    const name = this.animal()?.commonName ?? '';
    return this.isCompared() ? `Remove ${name} from compare` : `Add ${name} to compare`;
  });
  shareLabel = computed(() => `Share ${this.animal()?.commonName ?? ''}`);
  printLabel = computed(() => `Print ${this.animal()?.commonName ?? ''}`);
  shareStatus = signal<'copied' | 'error' | null>(null);
  shareMessage = computed(() => {
    const status = this.shareStatus();
    if (status === 'copied') return 'Link copied to clipboard';
    if (status === 'error') return 'Could not share or copy the link';
    return '';
  });
  imagesLoading = signal(true);
  noPhoto = computed(() => !this.imagesLoading() && (!this.heroImage() || this.heroFailed()));
  showDetails = signal(false);
  confirmOpen = signal(false);
  deleting = signal(false);
  deleteError = signal('');
  deleteTitle = computed(() => `Delete ${this.animal()?.commonName ?? 'this animal'}?`);
  deleteMessage = computed(
    () =>
      "This removes the animal and its pictures for good, and it drops out of Top searches. This can't be undone.",
  );
  protected readonly displayLabel = displayLabel;
  protected readonly shouldShowScientificName = shouldShowScientificName;
  protected readonly heightMeasurementLabel = heightMeasurementLabel;
  protected readonly rangeSentence = rangeSentence;
  protected readonly rangeAreaLabel = rangeAreaLabel;
  protected admin = inject(AdminKeyService);
  canEdit = computed(() => {
    const animal = this.animal();
    return (
      !!animal &&
      (this.admin.role() === 'admin' ||
        (this.admin.role() === 'tester' && animal.status === 'pending'))
    );
  });
  canDelete = computed(() => {
    const animal = this.animal();
    return (
      !!animal &&
      (this.admin.role() === 'admin' ||
        (this.admin.role() === 'tester' &&
          animal.status === 'pending' &&
          animal.submittedBy === 'tester'))
    );
  });
  protected compare = inject(CompareService);
  isCompared = computed(() => {
    const animal = this.animal();
    return !!animal && this.compare.ids().includes(animal.id);
  });
  compareHint = computed(() => {
    if (!this.isCompared()) return null;
    const selection = this.compare.selection();
    if (this.compare.ready()) {
      return {
        ready: true,
        text: `Compare ${selection[0].commonName} and ${selection[1].commonName}`,
      };
    }
    return { ready: false, text: `Picked for comparison (${selection.length}/2).` };
  });
  protected readonly priorityHeroId = signal<number | null>(null);
  protected galleryIndex = signal(0);
  heroImage = computed(() => this.galleryImages()[this.galleryIndex()] ?? null);
  galleryPosition = computed(() => this.galleryIndex() + 1);
  private animalService = inject(AnimalService);
  private router = inject(Router);
  private readonly navigationAnimal = this.router.currentNavigation()?.extras.state?.['animal'] as
    Animal | undefined;
  private readonly backToOrigin = inject(BackToOriginService);
  readonly backLabel = computed(() => {
    const origin = this.backToOrigin.origin();
    if (!origin) return 'Back to home';

    const segments = this.backToOrigin.pathSegments(origin);
    if (segments.length === 0) return 'Back to home';
    if (segments.length === 1 && segments[0] === 'animals') return 'Back to list';

    if (segments[0] === 'collections') {
      const title = COLLECTION_TITLES[segments[1] ?? ''];
      return title ? `Back to ${title}` : 'Back';
    }

    if (segments[0] === 'quiz') return 'Back to the quiz';
    if (segments[0] === 'compare') return 'Back to compare';
    return 'Back';
  });
  private title = inject(Title);
  private meta = inject(Meta);
  private animalRequest?: Subscription;
  private imagesRequest?: Subscription;
  private deleteRequest?: Subscription;
  private loadedId?: number;
  private loadedKey?: string | null;
  private recentlyViewed = inject(RecentlyViewedService);
  private favorites = inject(FavoritesService);
  isFavorite = computed(() => {
    const animal = this.animal();
    return !!animal && this.favorites.ids().has(animal.id);
  });
  private animalCatalog = inject(AnimalCatalogService);
  private readonly injector = inject(Injector);
  private readonly host = inject(ElementRef<HTMLElement>);
  private lightbox = viewChild<ImageLightbox>('lightbox');
  private failedImageIds = signal<Set<number>>(new Set());
  galleryImages = computed(() =>
    this.images().filter((image) => !this.failedImageIds().has(image.id)),
  );
  private fallbackImageIds = signal<Set<number>>(new Set());
  protected readonly lightboxImage = computed(() => {
    const image = this.heroImage();
    return image && this.fallbackImageIds().has(image.id) ? { ...image, media: null } : image;
  });
  private profileParts = computed(() => splitProfile(this.animal()?.profile));
  profileText = computed(() => this.profileParts().text);
  funFact = computed(() => this.profileParts().funFact);
  private shareStatusTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.shareStatusTimer);
      this.animalRequest?.unsubscribe();
      this.imagesRequest?.unsubscribe();
      this.deleteRequest?.unsubscribe();
      resetPageMeta(this.title, this.meta);
    });
    effect(() => {
      const id = Number(this.id());
      const key = this.admin.key();
      untracked(() => this.load(id, key));
    });
  }

  measurement(min: number | null, max: number | null, kind: MeasurementKind): string {
    return formatMeasurementRange(min, max, kind, {
      month: { one: 'month', other: 'months' },
      year: { one: 'year', other: 'years' },
    });
  }

  hasMeasurement(min: number | null, max: number | null, kind: MeasurementKind): boolean {
    return this.measurement(min, max, kind) !== '';
  }

  hasAnyStats(animal: Animal): boolean {
    return (
      isKnownIucnStatus(animal.iucnStatus) ||
      this.hasMeasurement(animal.lengthMmMin, animal.lengthMmMax, 'length') ||
      this.hasMeasurement(animal.wingspanMmMin ?? null, animal.wingspanMmMax ?? null, 'wingspan') ||
      this.hasMeasurement(animal.legSpanMmMin ?? null, animal.legSpanMmMax ?? null, 'legSpan') ||
      this.hasMeasurement(animal.heightMmMin, animal.heightMmMax, 'height') ||
      this.hasMeasurement(animal.weightGramsMin, animal.weightGramsMax, 'weight') ||
      this.hasMeasurement(animal.lifespanMonthsMin, animal.lifespanMonthsMax, 'lifespan') ||
      !!animal.habitatTypes?.length ||
      !!animal.rangeAreas?.length ||
      !!animal.unknownFacts?.length
    );
  }

  measurementVisibleForAnimal(animal: Animal, kind: MeasurementKind): boolean {
    const bounds: Record<MeasurementKind, [number | null, number | null]> = {
      length: [animal.lengthMmMin, animal.lengthMmMax],
      wingspan: [animal.wingspanMmMin ?? null, animal.wingspanMmMax ?? null],
      legSpan: [animal.legSpanMmMin ?? null, animal.legSpanMmMax ?? null],
      height: [animal.heightMmMin, animal.heightMmMax],
      weight: [animal.weightGramsMin, animal.weightGramsMax],
      lifespan: [animal.lifespanMonthsMin, animal.lifespanMonthsMax],
    };
    const [min, max] = bounds[kind];
    return isMeasurementVisibleForClass(kind, animal.taxonomicClass, min, max);
  }

  isUnknownMeasurement(animal: Animal, kind: MeasurementKind): boolean {
    return (
      (animal.unknownFacts?.includes(kind) ?? false) &&
      this.measurementVisibleForAnimal(animal, kind)
    );
  }

  knownIucnStatus(value: string | null | undefined): string {
    return isKnownIucnStatus(value) ? value.trim().toLowerCase() : '';
  }

  isLegSpanClass(value: string | null | undefined): boolean {
    return isMeasurementVisibleForClass('legSpan', value);
  }

  habitatTypesText(types: string[] | null | undefined): string {
    return (types ?? []).map((type) => displayLabel('habitat', type)).join(', ');
  }

  showCaption(img: AnimalImage): boolean {
    const animal = this.animal();
    return (
      !!img.caption?.trim() && !sameName(img.caption, animal?.commonName, animal?.scientificName)
    );
  }

  load(id: number, key: string | null): void {
    const keyChangedForSameAnimal =
      this.loadedId === id && this.loadedKey !== undefined && this.loadedKey !== key;
    const changedView = this.loadedId !== id || this.loadedKey !== key;
    this.loadedId = id;
    this.loadedKey = key;
    this.loadFailed.set(false);
    if (changedView) {
      this.lightbox()?.close();
      this.lightbox()?.resetView();
      this.deleteRequest?.unsubscribe();
      this.confirmOpen.set(false);
      this.deleting.set(false);
      this.deleteError.set('');
      this.loading.set(true);
      this.animal.set(null);
      this.images.set([]);
      this.showDetails.set(false);
      this.setShareStatus(null);
      resetPageMeta(this.title, this.meta);
      this.loadImages(id, key);
    }
    this.animalRequest?.unsubscribe();
    if (changedView && !keyChangedForSameAnimal && this.navigationAnimal?.id === id) {
      this.setAnimalData(this.navigationAnimal);
      return;
    }
    this.animalRequest = this.animalService.getById(id).subscribe({
      next: (data) => {
        if (!this.isCurrentView(id, key)) return;
        this.setAnimalData(data);
      },
      error: (error: unknown) => {
        if (!this.isCurrentView(id, key)) return;
        this.animal.set(null);
        resetPageMeta(this.title, this.meta);
        this.loading.set(false);
        const missing = error instanceof HttpErrorResponse && error.status === 404;
        this.loadFailed.set(!missing);
        if (keyChangedForSameAnimal && missing) {
          this.router.navigate(['/animals'], { replaceUrl: true });
        }
      },
    });
  }

  retry(): void {
    const id = Number(this.id());
    const key = this.admin.key();
    this.loading.set(true);
    this.loadImages(id, key);
    this.load(id, key);
  }

  loadImages(animalId: number, key: string | null): void {
    this.lightbox()?.close();
    this.lightbox()?.resetView();
    this.imagesLoading.set(true);
    this.galleryIndex.set(0);
    this.failedImageIds.set(new Set());
    this.fallbackImageIds.set(new Set());
    this.priorityHeroId.set(null);
    this.heroFailed.set(false);
    this.imagesRequest?.unsubscribe();
    this.imagesRequest = this.animalService.getImages(animalId).subscribe({
      next: (data) => {
        if (!this.isCurrentView(animalId, key)) return;
        this.images.set(data);
        this.priorityHeroId.set(data[0]?.id ?? null);
        this.imagesLoading.set(false);
      },
      error: () => {
        if (!this.isCurrentView(animalId, key)) return;
        this.images.set([]);
        this.imagesLoading.set(false);
      },
    });
  }

  onHeroError(imageId: number): void {
    const current = this.heroImage();
    if (!current || current.id !== imageId) return;
    if (this.photoSourceFor(current)?.selfHosted) {
      this.fallbackImageIds.update((ids) => new Set(ids).add(imageId));
      return;
    }
    this.markPhotoFailed(imageId);
  }

  onGalleryImageError(imageId: number): void {
    const image = this.images().find((item) => item.id === imageId);
    if (!image) return;
    if (this.photoSourceFor(image)?.selfHosted) {
      this.fallbackImageIds.update((ids) => new Set(ids).add(imageId));
      return;
    }
    this.markPhotoFailed(imageId);
  }

  showPreviousImage(): void {
    this.moveGallery(-1);
  }

  showNextImage(): void {
    this.moveGallery(1);
  }

  showImage(index: number): void {
    const images = this.galleryImages();
    if (!Number.isInteger(index) || index < 0 || index >= images.length) return;
    this.priorityHeroId.set(null);
    this.lightbox()?.resetView();
    this.galleryIndex.set(index);
    afterNextRender(
      () => {
        const host = this.host.nativeElement as HTMLElement;
        host
          .querySelector<HTMLElement>('.gallery-thumbnail.is-active')
          ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      },
      { injector: this.injector },
    );
  }

  onGalleryKeydown(event: KeyboardEvent): void {
    if (
      this.lightbox()?.isOpen() ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      !(event.currentTarget instanceof HTMLElement) ||
      (event.target instanceof Element && event.target.matches('input, textarea, select'))
    ) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      if (
        event.target instanceof Element &&
        event.target.matches('button, input, textarea, select')
      )
        return;
      event.preventDefault();
      this.lightbox()?.openFrom(event.currentTarget as HTMLElement);
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.showPreviousImage();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.showNextImage();
    }
  }

  openLightbox(opener: HTMLElement): void {
    this.lightbox()?.openFrom(opener);
  }

  toggleFavorite(): void {
    const animal = this.animal();
    if (!animal) return;
    this.favorites.toggle(animal.id, animal.commonName);
  }

  toggleCompare(): void {
    const animal = this.animal();
    if (!animal) return;
    this.compare.toggle(animal.id, animal.commonName);
  }

  async share(): Promise<void> {
    const animal = this.animal();
    if (!animal) return;
    const url = window.location.href;
    const data: ShareData = {
      title: animal.commonName,
      text: `Check out the ${animal.commonName} on Unusual Animals`,
      url,
    };
    if (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare(data))
    ) {
      try {
        await navigator.share(data);
        this.setShareStatus(null);
        return;
      } catch (error) {
        if ((error as Error | undefined)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      this.setShareStatus('copied');
    } catch {
      this.setShareStatus('error');
    }
  }

  print(): void {
    window.print();
  }

  rangeFactSource(animal: Animal) {
    return animal.factSources?.find((source) => source.fact === 'range') ?? null;
  }

  rangeFactSourceLabel(source: NonNullable<Animal['factSources']>[number]): string {
    const label = source.label?.trim();
    if (label) return label;
    return {
      dataset: 'Dataset',
      iucn: 'IUCN Red List',
      gbif: 'GBIF',
      wikipedia: 'Wikipedia',
      manual: 'Manual',
    }[source.sourceKind];
  }

  rangeFactSourceUrl(source: NonNullable<Animal['factSources']>[number]): string | null {
    if (!source.sourceUrl) return null;
    try {
      const url = new URL(source.sourceUrl);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
    } catch {
      return null;
    }
  }

  rangeFactSourceLicence(source: NonNullable<Animal['factSources']>[number]): string | null {
    return source.licenseName?.trim() || source.licenceName?.trim() || null;
  }

  rangeFactSourceLicenceUrl(source: NonNullable<Animal['factSources']>[number]): string | null {
    const value = source.licenseUrl || source.licenceUrl;
    if (!value) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
    } catch {
      return null;
    }
  }

  toggleDetails(): void {
    this.showDetails.update((value) => !value);
  }

  onDelete(): void {
    if (!this.canDelete() || !this.isCurrentView(this.loadedId!, this.loadedKey!)) return;
    this.deleteError.set('');
    this.confirmOpen.set(true);
  }

  cancelDelete(): void {
    if (this.deleting()) return;
    this.confirmOpen.set(false);
    this.deleteError.set('');
  }

  confirmDelete(): void {
    const animal = this.animal();
    const key = this.loadedKey;
    if (
      !animal ||
      !this.canDelete() ||
      this.deleting() ||
      key === undefined ||
      !this.isCurrentView(animal.id, key)
    )
      return;
    this.deleting.set(true);
    this.deleteError.set('');
    this.deleteRequest = this.animalService.delete(animal.id).subscribe({
      next: () => {
        if (!this.isCurrentView(animal.id, key)) return;
        this.animalCatalog.invalidate();
        this.confirmOpen.set(false);
        this.router.navigate(['/animals']);
      },
      error: (error: unknown) => {
        if (!this.isCurrentView(animal.id, key)) return;
        this.deleteError.set(
          error instanceof HttpErrorResponse && error.status === 403
            ? 'You do not have permission to perform this action.'
            : 'Could not delete this animal. Please try again.',
        );
        this.deleting.set(false);
      },
    });
  }

  onClose(): void {
    const origin = this.backToOrigin.origin();
    if (!origin || origin === '/') {
      this.router.navigate(['/']);
      return;
    }

    void this.router.navigateByUrl(this.router.parseUrl(origin));
  }

  protected isScientificTitle(): boolean {
    const animal = this.animal();
    const scientificName = animal?.scientificName?.trim();
    return (
      !!animal && !!scientificName && !shouldShowScientificName(animal.commonName, scientificName)
    );
  }

  protected thumbnailObjectPosition(image: AnimalImage): string {
    return photoObjectPosition(image.focusX, image.focusY, '50% 50%');
  }

  protected iucnAssessmentHref(value: string | null | undefined): string | null {
    const href = value?.trim();
    if (!href) return null;

    try {
      const url = new URL(href);
      return url.protocol === 'https:' && url.hostname ? href : null;
    } catch {
      return null;
    }
  }

  protected iucnAssessmentLabel(
    version: string | null | undefined,
    year: number | null | undefined,
  ): string {
    const redListVersion = version?.trim() ?? '';
    const details = ['IUCN Red List'];
    if (redListVersion) details[0] += ` (${redListVersion})`;
    if (year !== null && year !== undefined) details.push(`assessed ${year}`);
    return details.length > 1 ? `${details[0]}, ${details.slice(1).join(', ')}` : details[0];
  }

  protected photoSourceFor(image: AnimalImage | null): PhotoSource | null {
    if (!image) return null;
    const media = this.fallbackImageIds().has(image.id) ? null : image.media;
    return photoSource(image.url, media);
  }

  private setAnimalData(data: Animal): void {
    this.animal.set(data);
    if (isPublicAnimal(data)) this.recentlyViewed.record(data.id, data.commonName);
    this.compare.rename(data.id, data.commonName);
    applyPageMeta(
      this.title,
      this.meta,
      animalPageMeta({
        commonName: data.commonName,
        scientificName: data.scientificName,
        profile: data.profile,
        image: data.thumbnail?.src || data.thumbnailUrl,
        path: `/animals/${data.id}`,
      }),
    );
    this.loading.set(false);
  }

  private isCurrentView(id: number, key: string | null): boolean {
    return Object.is(Number(this.id()), id) && this.admin.key() === key;
  }

  private markPhotoFailed(imageId: number): void {
    const current = this.heroImage();
    if (!current || current.id !== imageId) {
      const failed = new Set(this.failedImageIds());
      failed.add(imageId);
      this.failedImageIds.set(failed);
      return;
    }
    const images = this.galleryImages();
    if (images.length < 2) {
      this.heroFailed.set(true);
      this.lightbox()?.close();
      return;
    }
    const failed = new Set(this.failedImageIds());
    failed.add(imageId);
    this.failedImageIds.set(failed);
    this.lightbox()?.resetView();
    if (this.galleryIndex() >= images.length - 1) this.galleryIndex.set(0);
    if (this.galleryImages().length === 0) this.lightbox()?.close();
  }

  private moveGallery(direction: -1 | 1): void {
    const count = this.galleryImages().length;
    if (count < 2) return;
    this.showImage((this.galleryIndex() + direction + count) % count);
  }

  private setShareStatus(status: 'copied' | 'error' | null): void {
    clearTimeout(this.shareStatusTimer);
    this.shareStatus.set(status);
    if (status) {
      this.shareStatusTimer = setTimeout(() => this.shareStatus.set(null), SHARE_STATUS_MS);
    }
  }
}
