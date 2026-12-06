import {
  Component,
  afterNextRender,
  computed,
  DestroyRef,
  ElementRef,
  effect,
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
import { Title } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { BackToOriginService } from '../shared/back-to-origin.service';
import { AnimalImage } from '../animal-model/animal-image.model';
import { formatMeasurementRange, MeasurementKind } from '../shared/unit-conversion';
import { ConfirmDialog } from '../shared/confirm-dialog/confirm-dialog';
import { sameName, wikimediaSrcset } from '../shared/wikimedia-image';
import { AdminKeyService } from '../admin/admin-key.service';
import { Language } from '../shared/i18n/languages';
import { LanguageService } from '../shared/i18n/language.service';
import type { TranslationKey } from '../shared/i18n/en';
import { RecentlyViewedService } from '../animals-list/recently-viewed.service';
import { FavoritesService } from '../animals-list/favorites.service';
import { splitProfile } from '../shared/profile';
import { LEGSPAN_CLASSES } from '../animal-form/animal-plausibility';
import { CompareService } from '../compare/compare.service';
import { MissingTranslationCountService } from '../shared/missing-translation-count.service';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { animalStatusLabel, isPublicAnimal } from '../shared/animal-status';
import { ImageLightbox } from './image-lightbox/image-lightbox';
import { SimilarAnimals } from './similar-animals/similar-animals';
import { HorizontalWheelScroll } from '../shared/horizontal-wheel-scroll.directive';

export const SHARE_STATUS_MS = 3000;

const COLLECTION_TITLE_KEYS: Record<string, TranslationKey> = {
  'at-risk': 'home.atRisk',
  tiny: 'home.tiny',
  longest: 'home.longest',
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
  ],
  templateUrl: './animal-detail.html',
  styleUrl: './animal-detail.css',
})
export class AnimalDetail {
  readonly srcset = wikimediaSrcset;

  measurement(min: number | null, max: number | null, kind: MeasurementKind): string {
    return formatMeasurementRange(
      min,
      max,
      kind,
      this.i18n.language(),
      {
        month: { one: this.i18n.t('unit.month'), other: this.i18n.t('unit.months') },
        year: { one: this.i18n.t('unit.year'), other: this.i18n.t('unit.years') },
      },
      {
        upTo: this.i18n.t('range.upTo'),
        atLeast: this.i18n.t('range.atLeast'),
      },
    );
  }

  hasMeasurement(min: number | null, max: number | null, kind: MeasurementKind): boolean {
    return this.measurement(min, max, kind) !== '';
  }

  hasAnyStats(animal: Animal): boolean {
    return (
      !!animal.iucnStatus?.trim() ||
      this.hasMeasurement(animal.lengthMmMin, animal.lengthMmMax, 'length') ||
      this.hasMeasurement(animal.wingspanMmMin ?? null, animal.wingspanMmMax ?? null, 'wingspan') ||
      this.hasMeasurement(animal.legSpanMmMin ?? null, animal.legSpanMmMax ?? null, 'legSpan') ||
      this.hasMeasurement(animal.heightMmMin, animal.heightMmMax, 'height') ||
      this.hasMeasurement(animal.weightGramsMin, animal.weightGramsMax, 'weight') ||
      this.hasMeasurement(animal.lifespanMonthsMin, animal.lifespanMonthsMax, 'lifespan') ||
      !!animal.habitatTypes?.length
    );
  }

  isLegSpanClass(value: string | null | undefined): boolean {
    const taxonomicClass = (value ?? '').trim().toLowerCase();
    return LEGSPAN_CLASSES.includes(taxonomicClass as (typeof LEGSPAN_CLASSES)[number]);
  }

  habitatTypesText(types: string[] | null | undefined): string {
    return (types ?? []).map((type) => this.i18n.tValue('habitat', type)).join(', ');
  }

  showCaption(img: AnimalImage): boolean {
    const animal = this.animal();
    return (
      !!img.caption?.trim() && !sameName(img.caption, animal?.commonName, animal?.scientificName)
    );
  }
  id = input.required<string>();

  private animalService = inject(AnimalService);
  private router = inject(Router);
  private readonly backToOrigin = inject(BackToOriginService);
  private title = inject(Title);
  private animalRequest?: Subscription;
  private imagesRequest?: Subscription;
  private deleteRequest?: Subscription;
  private loadedId?: number;
  private loadedKey?: string | null;
  protected admin = inject(AdminKeyService);
  protected i18n = inject(LanguageService);
  private recentlyViewed = inject(RecentlyViewedService);
  private favorites = inject(FavoritesService);
  protected compare = inject(CompareService);
  private translationCount = inject(MissingTranslationCountService);
  private animalCatalog = inject(AnimalCatalogService);
  private readonly injector = inject(Injector);
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly backLabel = computed(() => {
    const origin = this.backToOrigin.origin();
    if (!origin) return this.i18n.t('detail.back.home');

    const segments = this.backToOrigin.pathSegments(origin);
    if (segments.length === 0) return this.i18n.t('detail.back.home');
    if (segments.length === 1 && segments[0] === 'animals') return this.i18n.t('detail.back');

    if (segments[0] === 'collections') {
      const titleKey = COLLECTION_TITLE_KEYS[segments[1] ?? ''];
      return titleKey
        ? this.i18n.t('detail.back.theme', { name: this.i18n.t(titleKey) })
        : this.i18n.t('detail.back.generic');
    }

    if (segments[0] === 'quiz') return this.i18n.t('detail.back.quiz');
    if (segments[0] === 'compare') return this.i18n.t('detail.back.compare');
    return this.i18n.t('detail.back.generic');
  });
  private lightbox = viewChild<ImageLightbox>('lightbox');

  animal = signal<Animal | null>(null);
  statusLabel = computed(() => animalStatusLabel(this.animal()?.status));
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
  loading = signal(true);
  images = signal<AnimalImage[]>([]);
  private failedImageIds = signal<Set<number>>(new Set());
  protected galleryIndex = signal(0);
  galleryImages = computed(() =>
    this.images().filter((image) => !this.failedImageIds().has(image.id)),
  );
  heroImage = computed(() => this.galleryImages()[this.galleryIndex()] ?? null);
  galleryPosition = computed(() => this.galleryIndex() + 1);
  galleryCounter = computed(() =>
    this.i18n.t('detail.gallery.position', {
      current: this.galleryPosition(),
      total: this.galleryImages().length,
    }),
  );
  galleryPositionLabel = computed(() =>
    this.i18n.t('detail.gallery.positionLabel', {
      current: this.galleryPosition(),
      total: this.galleryImages().length,
    }),
  );
  heroFailed = signal(false);
  noPhoto = computed(() => !this.imagesLoading() && (!this.heroImage() || this.heroFailed()));

  private profileParts = computed(() => splitProfile(this.animal()?.profile));
  profileText = computed(() => this.profileParts().text);
  funFact = computed(() => this.profileParts().funFact);
  isFavorite = computed(() => {
    const animal = this.animal();
    return !!animal && this.favorites.ids().has(animal.id);
  });
  favoriteLabel = computed(() =>
    this.i18n.t(this.isFavorite() ? 'favorites.remove' : 'favorites.add', {
      name: this.animal()?.commonName ?? '',
    }),
  );
  isCompared = computed(() => {
    const animal = this.animal();
    return !!animal && this.compare.ids().includes(animal.id);
  });
  compareLabel = computed(() =>
    this.i18n.t(this.isCompared() ? 'compare.remove' : 'compare.add', {
      name: this.animal()?.commonName ?? '',
    }),
  );
  compareHint = computed(() => {
    if (!this.isCompared()) return null;
    const selection = this.compare.selection();
    if (this.compare.ready()) {
      return {
        ready: true,
        text: this.i18n.t('compare.ready', {
          a: selection[0].commonName,
          b: selection[1].commonName,
        }),
      };
    }
    return { ready: false, text: this.i18n.t('compare.selected', { count: selection.length }) };
  });
  shareLabel = computed(() =>
    this.i18n.t('detail.share', { name: this.animal()?.commonName ?? '' }),
  );
  printLabel = computed(() =>
    this.i18n.t('detail.print', { name: this.animal()?.commonName ?? '' }),
  );
  shareStatus = signal<'copied' | 'error' | null>(null);
  shareMessage = computed(() => {
    const status = this.shareStatus();
    if (status === 'copied') return this.i18n.t('detail.share.copied');
    if (status === 'error') return this.i18n.t('detail.share.error');
    return '';
  });
  private shareStatusTimer?: ReturnType<typeof setTimeout>;
  imagesLoading = signal(true);
  showDetails = signal(false);
  confirmOpen = signal(false);
  deleting = signal(false);
  deleteError = signal('');
  deleteTitle = computed(() =>
    this.i18n.t('detail.delete.title', {
      name: this.animal()?.commonName ?? this.i18n.t('detail.delete.thisAnimal'),
    }),
  );
  deleteMessage = computed(() => this.i18n.t('detail.delete.message'));

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.shareStatusTimer);
      this.animalRequest?.unsubscribe();
      this.imagesRequest?.unsubscribe();
      this.deleteRequest?.unsubscribe();
    });
    effect(() => {
      const id = Number(this.id());
      const language = this.i18n.language();
      const key = this.admin.key();
      untracked(() => this.load(id, language, key));
    });
    effect(() => {
      const images = this.galleryImages();
      const index = this.galleryIndex();
      if (images.length < 2) return;
      const current = images[index];
      if (!current || typeof Image === 'undefined') return;
      const neighbors = new Set([
        images[(index - 1 + images.length) % images.length],
        images[(index + 1) % images.length],
      ]);
      neighbors.forEach((image) => {
        if (image.id === current.id) return;
        const preload = new Image();
        const srcset = this.srcset(image.url);
        if (srcset) preload.srcset = srcset;
        preload.sizes = '(max-width: 900px) 100vw, 720px';
        preload.src = image.url;
      });
    });
  }

  load(id: number, language: Language, key: string | null): void {
    const keyChangedForSameAnimal =
      this.loadedId === id && this.loadedKey !== undefined && this.loadedKey !== key;
    const changedView = this.loadedId !== id || this.loadedKey !== key;
    this.loadedId = id;
    this.loadedKey = key;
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
      this.title.setTitle('Unusual Animals');
      this.loadImages(id, key);
    }
    this.animalRequest?.unsubscribe();
    this.animalRequest = this.animalService.getById(id, language).subscribe({
      next: (data) => {
        if (!this.isCurrentView(id, key) || this.i18n.language() !== language) return;
        this.animal.set(data);
        if (isPublicAnimal(data)) this.recentlyViewed.record(data.id, data.commonName);
        this.compare.rename(data.id, data.commonName);
        this.title.setTitle(`${data.commonName} · Unusual Animals`);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        if (!this.isCurrentView(id, key) || this.i18n.language() !== language) return;
        this.animal.set(null);
        this.title.setTitle('Unusual Animals');
        this.loading.set(false);
        if (keyChangedForSameAnimal && error instanceof HttpErrorResponse && error.status === 404) {
          this.router.navigate(['/animals'], { replaceUrl: true });
        }
      },
    });
  }

  private isCurrentView(id: number, key: string | null): boolean {
    return Object.is(Number(this.id()), id) && this.admin.key() === key;
  }

  loadImages(animalId: number, key: string | null): void {
    this.lightbox()?.close();
    this.lightbox()?.resetView();
    this.imagesLoading.set(true);
    this.galleryIndex.set(0);
    this.failedImageIds.set(new Set());
    this.heroFailed.set(false);
    this.imagesRequest?.unsubscribe();
    this.imagesRequest = this.animalService.getImages(animalId).subscribe({
      next: (data) => {
        if (!this.isCurrentView(animalId, key)) return;
        this.images.set(data);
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

  showPreviousImage(): void {
    this.moveGallery(-1);
  }

  showNextImage(): void {
    this.moveGallery(1);
  }

  showImage(index: number): void {
    const images = this.galleryImages();
    if (!Number.isInteger(index) || index < 0 || index >= images.length) return;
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

  private moveGallery(direction: -1 | 1): void {
    const count = this.galleryImages().length;
    if (count < 2) return;
    this.showImage((this.galleryIndex() + direction + count) % count);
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
      text: this.i18n.t('detail.share.text', { name: animal.commonName }),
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

  private setShareStatus(status: 'copied' | 'error' | null): void {
    clearTimeout(this.shareStatusTimer);
    this.shareStatus.set(status);
    if (status) {
      this.shareStatusTimer = setTimeout(() => this.shareStatus.set(null), SHARE_STATUS_MS);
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
        this.translationCount.refresh();
        this.animalCatalog.invalidate();
        this.confirmOpen.set(false);
        this.router.navigate(['/animals']);
      },
      error: (error: unknown) => {
        if (!this.isCurrentView(animal.id, key)) return;
        this.deleteError.set(
          this.i18n.t(
            error instanceof HttpErrorResponse && error.status === 403
              ? 'admin.accessDenied'
              : 'detail.delete.error',
          ),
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

    const segments = this.backToOrigin.pathSegments(origin);
    if (segments.length === 1 && segments[0] === 'animals') {
      this.router.navigate(['/animals']);
      return;
    }

    this.router.navigateByUrl(this.router.parseUrl(origin));
  }
}
