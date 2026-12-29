import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { of, Subject, throwError } from 'rxjs';
import { AnimalDetail } from './animal-detail';
import { AnimalService } from '../shared/animal.service';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { Animal } from '../animal-model/animal.model';
import { AnimalImage } from '../animal-model/animal-image.model';
import { AdminKeyService } from '../admin/admin-key.service';
import { signal } from '@angular/core';

type DialogShim = { showModal?: () => void; close?: () => void };

const okapi = {
  id: 2,
  commonName: 'Okapi',
  scientificName: 'Okapia johnstoni',
  family: 'Giraffidae',
  taxonomicClass: 'mammal',
  lengthMmMin: 1800,
  lengthMmMax: 2500,
  heightMmMin: 1400,
  heightMmMax: 1700,
  weightGramsMin: 200000,
  weightGramsMax: 350000,
  lifespanMonthsMin: 240,
  lifespanMonthsMax: 360,
  iucnStatus: 'endangered',
  habitat: null,
  habitatTypes: [],
  rangeRegion: null,
  dangerLevel: null,
  activityPattern: null,
  skittishness: null,
  handlingOk: null,
  rangeKind: null,
  profile: null,
  thumbnailUrl: null,
  createdAt: '2026-10-08T10:00:00',
  updatedAt: '2026-10-08T10:00:00',
} as unknown as Animal;

describe('AnimalDetail delete confirmation', () => {
  beforeAll(() => {
    const proto = HTMLDialogElement.prototype as unknown as DialogShim;
    proto.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });

  async function setup(deleteResult: () => ReturnType<AnimalService['delete']>) {
    const service = {
      getById: vi.fn(() => of(okapi)),
      getImages: vi.fn(() => of([])),
      delete: vi.fn(deleteResult),
    };
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: service },
        {
          provide: AdminKeyService,
          useValue: { key: signal('key'), unlocked: signal(true), role: signal('admin') },
        },
      ],
    });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const invalidate = vi.spyOn(TestBed.inject(AnimalCatalogService), 'invalidate');
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await settle();
    const query = <T extends HTMLElement>(selector: string) => element.querySelector(selector) as T;
    return { fixture, element, service, navigate, invalidate, settle, query };
  }

  it('opens the dialog instead of deleting right away', async () => {
    const { service, settle, query } = await setup(() => of(undefined));

    query<HTMLButtonElement>('.actions .delete').click();
    await settle();

    expect(query<HTMLDialogElement>('dialog').open).toBe(true);
    expect(query('.confirm-title').textContent).toContain('Delete Okapi?');
    expect(query('.confirm-message').textContent).toContain('its pictures for good');
    expect(service.delete).not.toHaveBeenCalled();
  });

  it('cancel closes the dialog without calling the service', async () => {
    const { service, navigate, settle, query } = await setup(() => of(undefined));

    query<HTMLButtonElement>('.actions .delete').click();
    await settle();
    query<HTMLButtonElement>('.confirm-cancel').click();
    await settle();

    expect(query<HTMLDialogElement>('dialog').open).toBe(false);
    expect(service.delete).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('Escape closes the dialog without calling the service', async () => {
    const { service, settle, query } = await setup(() => of(undefined));

    query<HTMLButtonElement>('.actions .delete').click();
    await settle();
    query<HTMLDialogElement>('dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle();

    expect(query<HTMLDialogElement>('dialog').open).toBe(false);
    expect(service.delete).not.toHaveBeenCalled();
  });

  it('confirm deletes the animal and goes back to the list', async () => {
    const { service, navigate, invalidate, settle, query } = await setup(() => of(undefined));
    query<HTMLButtonElement>('.actions .delete').click();
    await settle();
    query<HTMLButtonElement>('.confirm-delete').click();
    await settle();

    expect(service.delete).toHaveBeenCalledTimes(1);
    expect(service.delete).toHaveBeenCalledWith(2);
    expect(invalidate).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith(['/animals']);
  });

  it('shows a busy Delete button while the request runs', async () => {
    const pending = new Subject<void>();
    const { settle, query } = await setup(() => pending.asObservable());

    query<HTMLButtonElement>('.actions .delete').click();
    await settle();
    query<HTMLButtonElement>('.confirm-delete').click();
    await settle();

    const confirm = query<HTMLButtonElement>('.confirm-delete');
    expect(confirm.textContent?.trim()).toBe('Deleting...');
    expect(confirm.disabled).toBe(true);
    expect(query<HTMLButtonElement>('.confirm-cancel').disabled).toBe(true);
    pending.complete();
  });

  it('shows the error inside the dialog and stays on the page when delete fails', async () => {
    const { service, navigate, invalidate, settle, query } = await setup(() =>
      throwError(() => new Error('offline')),
    );

    query<HTMLButtonElement>('.actions .delete').click();
    await settle();
    query<HTMLButtonElement>('.confirm-delete').click();
    await settle();

    expect(service.delete).toHaveBeenCalledTimes(1);
    expect(invalidate).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(query<HTMLDialogElement>('dialog').open).toBe(true);
    expect(query('.confirm-error').textContent).toContain('Could not delete this animal.');
    expect(query<HTMLButtonElement>('.confirm-delete').disabled).toBe(false);
  });

  it('shows the localized access-denied message when delete returns 403', async () => {
    const { settle, query } = await setup(() =>
      throwError(() => new HttpErrorResponse({ status: 403 })),
    );

    query<HTMLButtonElement>('.actions .delete').click();
    await settle();
    query<HTMLButtonElement>('.confirm-delete').click();
    await settle();

    expect(query('[role="alert"]').textContent?.trim()).toBe(
      'You do not have permission to perform this action.',
    );
  });
});

describe('AnimalDetail hero', () => {
  const photo = {
    id: 7,
    animalId: 2,
    url: 'https://upload.wikimedia.org/wikipedia/commons/9/9f/Okapia_johnstoni_17zz.jpg',
    caption: 'Okapi',
  } as AnimalImage;
  const secondPhoto = {
    ...photo,
    id: 8,
    url: 'https://upload.wikimedia.org/wikipedia/commons/8/8a/Okapi_forest.jpg',
    caption: 'Okapi in the forest',
    attribution: 'Forest photographer',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Okapi_forest.jpg',
    licenseName: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  } as AnimalImage;
  const thirdPhoto = {
    ...photo,
    id: 9,
    url: 'https://upload.wikimedia.org/wikipedia/commons/7/7a/Okapi_river.jpg',
    caption: 'Okapi by the river',
    attribution: null,
    sourcePageUrl: null,
  } as AnimalImage;

  beforeAll(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.removeAttribute('open');
        this.dispatchEvent(new Event('close'));
      },
    });
  });

  beforeEach(() => {
    document.body.style.overflow = '';
  });

  async function setup(images: AnimalImage[], imageResult?: Subject<AnimalImage[]>) {
    const service = {
      getById: vi.fn(() => of(okapi)),
      getImages: vi.fn(() => (imageResult ? imageResult.asObservable() : of(images))),
      delete: vi.fn(() => of(undefined)),
    };
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: service },
        {
          provide: AdminKeyService,
          useValue: { key: signal('key'), unlocked: signal(true), role: signal('admin') },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await settle();
    const intro = () => element.querySelector('.intro') as HTMLElement;
    return { fixture, element, intro, settle, component: fixture.componentInstance };
  }

  it('keeps text before the photo in the DOM while preserving the layout', async () => {
    const { element, intro } = await setup([photo]);

    expect(intro().classList).not.toContain('no-photo');
    expect(intro().dataset['layout']).toBeUndefined();
    expect(element.querySelector('.hero .hero-image')).not.toBeNull();
    expect(element.querySelector('.hero .detail-header')).toBeNull();
    const children = Array.from(intro().children).map((child) => child.className);
    expect(children).toEqual(['intro-text', 'hero']);
  });

  it('shows a single photo with its caption and credit but no gallery controls', async () => {
    const { element } = await setup([
      {
        ...photo,
        caption: 'Okapi in the forest',
        attribution: 'Forest photographer',
        sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Okapi_forest.jpg',
      },
    ]);

    expect(element.querySelector('.hero-caption')?.textContent?.trim()).toBe('Okapi in the forest');
    expect(element.querySelector('.image-credit')?.textContent?.trim()).toBe(
      'Credit: Forest photographer',
    );
    expect(element.querySelector('.gallery-arrow')).toBeNull();
    expect(element.querySelector('.gallery-counter')).toBeNull();
    expect(element.querySelector('.gallery-thumbnails')).toBeNull();
  });

  it('falls back from a failed self-hosted hero before broken-photo handling', async () => {
    const media = {
      src: '/media/9f/okapi-960.webp',
      srcset: '/media/9f/okapi-480.webp 480w, /media/9f/okapi-960.webp 960w',
      width: 960,
      height: 640,
    };
    const { fixture, element, component, settle } = await setup([{ ...photo, media }, secondPhoto]);
    const hero = () => element.querySelector<HTMLImageElement>('.hero-image')!;
    const thumbnails = () => element.querySelectorAll<HTMLImageElement>('.gallery-thumbnail img');

    expect(hero().getAttribute('src')).toBe(media.src);
    expect(hero().getAttribute('srcset')).toBe(media.srcset);
    expect(hero().getAttribute('width')).toBe('960');
    expect(hero().getAttribute('height')).toBe('640');
    expect(hero().getAttribute('loading')).toBe('eager');
    expect(hero().getAttribute('fetchpriority')).toBe('high');
    expect(thumbnails()[0].getAttribute('src')).toBe(media.src);
    expect(thumbnails()[0].getAttribute('loading')).toBe('lazy');

    hero().click();
    await settle();
    const lightboxImage = () => element.querySelector<HTMLImageElement>('.lightbox-image')!;
    expect(lightboxImage().getAttribute('src')).toBe(media.src);
    hero().dispatchEvent(new Event('error'));
    await settle();
    expect(lightboxImage().getAttribute('src')).toBe(photo.url);
    expect(hero().getAttribute('src')).toBe(photo.url);
    expect(component.noPhoto()).toBe(false);

    hero().dispatchEvent(new Event('error'));
    await settle();
    expect(component.galleryImages().map((image) => image.id)).toEqual([secondPhoto.id]);
    component.showImage(0);
    await settle();
    expect(hero().getAttribute('loading')).toBe('lazy');
    expect(hero().getAttribute('fetchpriority')).toBeNull();
    expect(fixture.nativeElement.querySelector('.lightbox-image')).not.toBeNull();
  });

  it('renders selectable thumbnails in order and removes failed photos from the strip', async () => {
    const images = [
      { ...photo, caption: null, attribution: null, sourcePageUrl: null },
      secondPhoto,
      thirdPhoto,
    ];
    const { element, component, settle } = await setup(images);
    const thumbnails = () => element.querySelectorAll<HTMLButtonElement>('.gallery-thumbnail');
    const strip = element.querySelector<HTMLElement>('.thumbnail-strip');

    expect(element.querySelector('nav.thumbnail-strip')).toBeNull();
    expect(strip?.getAttribute('role')).toBe('group');
    expect(strip?.hasAttribute('appHorizontalWheel')).toBe(true);
    expect(thumbnails()).toHaveLength(3);
    expect(thumbnails()[0].getAttribute('aria-current')).toBe('true');
    expect(thumbnails()[0].getAttribute('aria-label')).toBe('Photo 1 of 3');
    expect(thumbnails()[1].getAttribute('aria-label')).toBe('Photo 2 of 3');
    expect(thumbnails()[0].querySelector('img')?.getAttribute('sizes')).toBe('72px');
    expect(thumbnails()[0].tabIndex).toBe(0);

    thumbnails()[1].focus();
    thumbnails()[1].click();
    await settle();

    expect(thumbnails()[1].getAttribute('aria-current')).toBe('true');
    expect(element.querySelector<HTMLImageElement>('.hero-image')?.src).toBe(secondPhoto.url);
    expect(element.querySelector('.hero-caption')?.textContent?.trim()).toBe('Okapi in the forest');
    expect(element.querySelector('.image-credit')?.textContent).toContain('Forest photographer');

    component.onHeroError(secondPhoto.id);
    await settle();
    expect(thumbnails()).toHaveLength(2);
    expect(thumbnails()[0].getAttribute('aria-label')).toBe('Photo 1 of 2');
  });

  it('falls back from a failed self-hosted gallery thumbnail before dropping the photo', async () => {
    const media = {
      src: '/media/8a/okapi-forest-960.webp',
      srcset: '/media/8a/okapi-forest-480.webp 480w, /media/8a/okapi-forest-960.webp 960w',
      width: 960,
      height: 640,
    };
    const { element, settle } = await setup([photo, { ...secondPhoto, media }]);
    const thumbnails = () => element.querySelectorAll<HTMLImageElement>('.gallery-thumbnail img');

    expect(thumbnails()).toHaveLength(2);
    expect(thumbnails()[1].getAttribute('src')).toBe(media.src);

    thumbnails()[1].dispatchEvent(new Event('error'));
    await settle();

    expect(thumbnails()).toHaveLength(2);
    expect(thumbnails()[1].getAttribute('src')).toBe(secondPhoto.url);
    expect(element.querySelector('.hero-image')?.getAttribute('src')).toBe(photo.url);

    thumbnails()[1].dispatchEvent(new Event('error'));
    await settle();

    expect(element.querySelector('.thumbnail-strip')).toBeNull();
    expect(element.querySelector('.hero-image')?.getAttribute('src')).toBe(photo.url);
  });

  it('navigates through photos in API order, wraps both ways and updates caption and credit', async () => {
    const images = [
      { ...photo, caption: null, attribution: null, sourcePageUrl: null },
      secondPhoto,
      thirdPhoto,
    ] as AnimalImage[];
    const { element, settle } = await setup(images);
    const image = () => element.querySelector<HTMLImageElement>('.hero-image')!;
    const counter = () => element.querySelector('.gallery-counter')?.textContent?.trim();
    const next = () => element.querySelector<HTMLButtonElement>('.gallery-arrow.next')!.click();
    const previous = () =>
      element.querySelector<HTMLButtonElement>('.gallery-arrow.previous')!.click();
    const nextButton = element.querySelector<HTMLButtonElement>('.gallery-arrow.next')!;

    expect(element.querySelector('.hero')?.getAttribute('aria-label')).toBe('Photos');
    expect(image().getAttribute('src')).toBe(photo.url);
    expect(nextButton.classList.contains('btn')).toBe(false);
    expect(nextButton.classList.contains('btn-secondary')).toBe(false);
    expect(nextButton.classList.contains('photo-nav-arrow')).toBe(true);
    const galleryCounter = element.querySelector<HTMLElement>('.gallery-counter')!;
    expect(galleryCounter.classList.contains('photo-nav-counter')).toBe(true);
    expect(galleryCounter.classList.contains('btn')).toBe(false);
    expect(galleryCounter.classList.contains('btn-secondary')).toBe(false);
    expect(galleryCounter.classList.contains('btn-sm')).toBe(false);
    expect(counter()).toBe('1 / 3');
    expect(element.querySelector('.hero-caption')).toBeNull();
    expect(element.querySelector('.image-credit')).toBeNull();
    expect(element.querySelector('.gallery')).toBeNull();

    const firstImage = image();
    next();
    await settle();
    expect(element.querySelector<HTMLDialogElement>('.lightbox')?.open).toBe(false);
    expect(image().getAttribute('src')).toBe(secondPhoto.url);
    expect(image()).not.toBe(firstImage);
    expect(counter()).toBe('2 / 3');
    expect(element.querySelector('.hero-caption')?.textContent?.trim()).toBe('Okapi in the forest');
    expect(element.querySelector('.image-credit')?.textContent).toContain('Forest photographer');

    next();
    await settle();
    expect(image().getAttribute('src')).toBe(thirdPhoto.url);
    expect(counter()).toBe('3 / 3');
    expect(element.querySelector('.hero-caption')?.textContent?.trim()).toBe('Okapi by the river');
    expect(element.querySelector('.image-credit')).toBeNull();

    next();
    await settle();
    expect(image().getAttribute('src')).toBe(photo.url);
    expect(counter()).toBe('1 / 3');

    previous();
    await settle();
    expect(image().getAttribute('src')).toBe(thirdPhoto.url);
    expect(counter()).toBe('3 / 3');
  });

  it('uses focused-region arrow keys and ignores keys outside the gallery or with modifiers', async () => {
    const { element, settle } = await setup([photo, secondPhoto, thirdPhoto]);
    const gallery = element.querySelector<HTMLElement>('.hero')!;
    const counter = () => element.querySelector('.gallery-counter')?.textContent?.trim();

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle();
    expect(counter()).toBe('1 / 3');

    gallery.focus();
    gallery.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle();
    expect(counter()).toBe('2 / 3');

    gallery.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await settle();
    expect(counter()).toBe('1 / 3');

    gallery.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await settle();
    expect(counter()).toBe('3 / 3');

    gallery.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', ctrlKey: true, bubbles: true }),
    );
    await settle();
    expect(counter()).toBe('3 / 3');

    const input = document.createElement('input');
    gallery.append(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle();
    expect(counter()).toBe('3 / 3');
  });

  it('keeps gallery arrow keys working after closing the lightbox restores opener focus', async () => {
    const { fixture, element, settle } = await setup([photo, secondPhoto, thirdPhoto]);
    const opener = element.querySelector<HTMLButtonElement>('.hero-image-button')!;
    const gallery = element.querySelector<HTMLElement>('.hero')!;

    opener.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.lightbox-close')!.click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(opener);

    gallery.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle();
    expect(element.querySelector('.gallery-counter')?.textContent?.trim()).toBe('2 / 3');
  });

  it('shows a non-interactive placeholder when the photo fails to load', async () => {
    const { element, intro, settle } = await setup([photo]);
    const dialog = element.querySelector<HTMLDialogElement>('.lightbox')!;

    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    expect(dialog.open).toBe(true);

    element.querySelector('.lightbox-image')!.dispatchEvent(new Event('error'));
    await settle();

    expect(element.querySelector('.hero')?.tagName).toBe('DIV');
    expect(element.querySelector('app-no-photo-placeholder')).not.toBeNull();
    expect(element.querySelector('.hero button')).toBeNull();
    expect(dialog.open).toBe(false);
    expect(intro().classList).not.toContain('no-photo');
    expect(element.querySelector('.intro-text h2')?.textContent).toContain('Okapi');
  });

  it('shows a placeholder in the hero slot when the animal has no photos', async () => {
    const { element, intro } = await setup([]);

    expect(element.querySelector('.hero')?.tagName).toBe('DIV');
    expect(element.querySelector('app-no-photo-placeholder')?.textContent).toContain(
      'No photo known yet',
    );
    expect(element.querySelector('.hero-frame')).not.toBeNull();
    expect(intro().classList).not.toContain('no-photo');
    expect(element.querySelector('.no-images')).toBeNull();
  });

  it('keeps the animal profile when the photo list fails to load', async () => {
    const service = {
      getById: vi.fn(() => of(okapi)),
      getImages: vi.fn(() => throwError(() => new HttpErrorResponse({ status: 500 }))),
      delete: vi.fn(() => of(undefined)),
    };
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: service },
        {
          provide: AdminKeyService,
          useValue: { key: signal('key'), unlocked: signal(true), role: signal('admin') },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance.animal()?.commonName).toBe('Okapi');
    expect(fixture.componentInstance.images()).toEqual([]);
    expect(fixture.componentInstance.imagesLoading()).toBe(false);
    expect(element.querySelector('.intro-text h2')?.textContent).toContain('Okapi');
    expect(element.querySelector('app-no-photo-placeholder')).not.toBeNull();
  });

  it('does not show a placeholder while the image list is still loading', async () => {
    const pending = new Subject<AnimalImage[]>();
    const { element, settle } = await setup([], pending);

    expect(element.querySelector('app-no-photo-placeholder')).toBeNull();
    expect(element.querySelector('.intro')?.classList).not.toContain('no-photo');

    pending.next([]);
    await settle();

    expect(element.querySelector('app-no-photo-placeholder')).not.toBeNull();
  });

  it('shows the photo again after loading another animal', async () => {
    const { fixture, element, settle } = await setup([photo, secondPhoto, thirdPhoto]);
    element.querySelector<HTMLButtonElement>('.gallery-arrow.next')!.click();
    await settle();
    expect(element.querySelector('.gallery-counter')?.textContent?.trim()).toBe('2 / 3');

    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    await settle();
    element.querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Zoom in"]')!.click();
    await settle();
    expect(element.querySelector('.lightbox-zoom-level')?.textContent?.trim()).toBe('1.25×');
    expect(element.querySelector<HTMLDialogElement>('.lightbox')?.open).toBe(true);

    fixture.componentRef.setInput('id', '3');
    await settle();

    expect(element.querySelector<HTMLDialogElement>('.lightbox')?.open).toBe(false);
    expect(element.querySelector('.hero .hero-image')?.getAttribute('src')).toBe(photo.url);
    expect(element.querySelector('.gallery-counter')?.textContent?.trim()).toBe('1 / 3');
    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    await settle();
    expect(element.querySelector('.lightbox-image')?.getAttribute('src')).toBe(photo.url);
    expect(element.querySelector('.lightbox-zoom-level')?.textContent?.trim()).toBe('1×');
  });

  it('skips a failed current photo while other photos remain', async () => {
    const { element, settle } = await setup([photo, secondPhoto, thirdPhoto]);

    element.querySelector('.hero-image')!.dispatchEvent(new Event('error'));
    await settle();

    expect(element.querySelector('.hero-image')?.getAttribute('src')).toBe(secondPhoto.url);
    expect(element.querySelector('.gallery-counter')?.textContent?.trim()).toBe('1 / 2');
    expect(element.querySelector('.hero')).not.toBeNull();
    expect(element.querySelector('.intro')?.classList).not.toContain('no-photo');
  });

  it('hides the caption when it only repeats the name', async () => {
    const { element } = await setup([photo]);

    expect(element.querySelector('.hero-caption')).toBeNull();
  });

  it('shows a real caption under the photo', async () => {
    const { element } = await setup([{ ...photo, caption: 'Okapi at Epulu' }]);

    expect(element.querySelector('.hero figcaption.hero-caption')?.textContent).toContain(
      'Okapi at Epulu',
    );
  });

  it('shows linked artist and licence credit under the photo', async () => {
    const { element } = await setup([
      {
        ...photo,
        attribution: 'Charles J. Sharp',
        sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Okapia_johnstoni_17zz.jpg',
        licenseName: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    ]);

    const credit = element.querySelector('.hero .image-credit');
    expect(credit?.textContent).toContain('Credit');
    expect(credit?.textContent?.trim()).toBe('Credit: Charles J. Sharp, CC BY-SA 4.0');
    const links = Array.from(credit?.querySelectorAll('a') ?? []);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'https://commons.wikimedia.org/wiki/File:Okapia_johnstoni_17zz.jpg',
      'https://creativecommons.org/licenses/by-sa/4.0/',
    ]);
    expect(links.every((link) => link.getAttribute('target') === '_blank')).toBe(true);
    expect(links.every((link) => link.getAttribute('rel') === 'noopener noreferrer')).toBe(true);
  });

  it('opens the modal from the photo button without opening from gallery controls or credit', async () => {
    const { fixture, element, settle } = await setup([photo, secondPhoto, thirdPhoto]);
    const dialog = () => element.querySelector<HTMLDialogElement>('.lightbox')!;
    const controls = element.querySelector<HTMLElement>('.gallery-controls')!;
    const arrow = element.querySelector<HTMLButtonElement>('.gallery-arrow.next')!;

    expect(getComputedStyle(controls).pointerEvents).toBe('none');
    expect(getComputedStyle(arrow).pointerEvents).toBe('auto');

    arrow.click();
    await settle();
    expect(dialog().open).toBe(false);
    expect(element.querySelector('.gallery-counter')?.textContent?.trim()).toBe('2 / 3');

    const creditLink = element.querySelector<HTMLAnchorElement>('.hero .image-credit a')!;
    creditLink.addEventListener('click', (event) => event.preventDefault(), { once: true });
    creditLink.click();
    await settle();
    expect(dialog().open).toBe(false);

    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    fixture.detectChanges();
    expect(dialog().open).toBe(true);
    expect(dialog().querySelector('.lightbox-image')?.getAttribute('src')).toBe(secondPhoto.url);
  });

  it('opens with Enter or Space on the focused gallery and ignores modified activation', async () => {
    const { fixture, element } = await setup([photo]);
    const gallery = element.querySelector<HTMLElement>('.hero')!;
    const dialog = element.querySelector<HTMLDialogElement>('.lightbox')!;

    gallery.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }),
    );
    expect(dialog.open).toBe(false);

    gallery.focus();
    gallery.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(dialog.open).toBe(true);
    element.querySelector<HTMLButtonElement>('.lightbox-close')!.click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(gallery);

    gallery.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    fixture.detectChanges();
    expect(dialog.open).toBe(true);
  });

  it('locks body scrolling and restores the opener focus when closed', async () => {
    const { fixture, element } = await setup([photo]);
    const opener = element.querySelector<HTMLButtonElement>('.hero-image-button')!;
    const dialog = element.querySelector<HTMLDialogElement>('.lightbox')!;
    const close = element.querySelector<HTMLButtonElement>('.lightbox-close')!;
    const originalOverflow = 'clip';
    document.body.style.overflow = originalOverflow;
    opener.click();
    fixture.detectChanges();

    expect(document.body.style.overflow).toBe('hidden');
    expect(dialog.querySelector('button')).toBe(close);
    expect(document.activeElement).toBe(close);

    const dialogPointerDown = vi.fn();
    dialog.addEventListener('pointerdown', dialogPointerDown);
    close.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    expect(dialogPointerDown).not.toHaveBeenCalled();

    close.click();
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe(originalOverflow);
    expect(document.activeElement).toBe(opener);
  });

  it('closes on Escape and a backdrop click', async () => {
    const { fixture, element } = await setup([photo]);
    const dialog = element.querySelector<HTMLDialogElement>('.lightbox')!;
    const opener = element.querySelector<HTMLButtonElement>('.hero-image-button')!;

    opener.click();
    fixture.detectChanges();
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    fixture.detectChanges();
    expect(cancel.defaultPrevented).toBe(true);
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(opener);

    opener.click();
    fixture.detectChanges();
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('closes on a stage click but not an image click or the click after a drag', async () => {
    const { fixture, element } = await setup([photo]);
    const opener = element.querySelector<HTMLButtonElement>('.hero-image-button')!;
    const dialog = element.querySelector<HTMLDialogElement>('.lightbox')!;
    const stage = element.querySelector<HTMLElement>('.lightbox-stage')!;
    const image = element.querySelector<HTMLImageElement>('.lightbox-image')!;

    opener.click();
    fixture.detectChanges();
    image.click();
    fixture.detectChanges();
    expect(dialog.open).toBe(true);
    expect(getComputedStyle(image).cursor).toBe('zoom-in');

    element.querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Zoom in"]')!.click();
    fixture.detectChanges();
    expect(getComputedStyle(image).cursor).toBe('grab');
    const pointerEvent = (type: string, x: number) => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: 'mouse' },
        clientX: { value: x },
        clientY: { value: 100 },
      });
      stage.dispatchEvent(event);
    };
    pointerEvent('pointerdown', 100);
    pointerEvent('pointermove', 120);
    pointerEvent('pointerup', 120);
    stage.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    fixture.detectChanges();
    expect(dialog.open).toBe(true);

    stage.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(dialog.open).toBe(false);
  });

  it('fits the image in the lightbox stage and prevents native image dragging while panning', async () => {
    const { fixture, element } = await setup([photo]);
    const opener = element.querySelector<HTMLButtonElement>('.hero-image-button')!;
    opener.click();
    fixture.detectChanges();

    const stage = element.querySelector<HTMLElement>('.lightbox-stage')!;
    const image = element.querySelector<HTMLImageElement>('.lightbox-image')!;
    const viewer = element.querySelector<HTMLElement>('.lightbox-viewer')!;
    const viewerStyle = getComputedStyle(viewer);
    const stageStyle = getComputedStyle(stage);
    expect(viewerStyle.flexGrow).toBe('1');
    expect(viewerStyle.flexShrink).toBe('1');
    expect(viewerStyle.flexBasis).toBe('0px');
    expect(stageStyle.minHeight).toBe('0px');
    expect(stageStyle.minWidth).toBe('0px');
    expect(stageStyle.width).toBe('100%');
    expect(stageStyle.height).toBe('100%');
    expect(stageStyle.gridTemplateRows).toMatch(/^minmax\(0(?:px)?, 1fr\)$/);
    expect(stageStyle.gridTemplateColumns).toMatch(/^minmax\(0(?:px)?, 1fr\)$/);
    expect(image.draggable).toBe(false);

    const dragStart = new Event('dragstart', { bubbles: true, cancelable: true });
    image.dispatchEvent(dragStart);
    expect(dragStart.defaultPrevented).toBe(true);

    Object.defineProperties(stage, {
      clientWidth: { configurable: true, value: 600 },
      clientHeight: { configurable: true, value: 400 },
    });
    Object.defineProperties(image, {
      clientWidth: { configurable: true, value: 600 },
      clientHeight: { configurable: true, value: 400 },
    });
    element.querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Zoom in"]')!.click();
    fixture.detectChanges();

    const pointer = (type: string, x: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: 'mouse' },
        clientX: { value: x },
        clientY: { value: 100 },
      });
      image.dispatchEvent(event);
      return event;
    };
    const pointerDown = pointer('pointerdown', 100);
    expect(pointerDown.defaultPrevented).toBe(true);
    pointer('pointermove', 130);
    fixture.detectChanges();
    const pannedTransform = image.style.transform;
    expect(pannedTransform).toContain('translate(30px, 0px)');

    const dragDuringPan = new Event('dragstart', { bubbles: true, cancelable: true });
    image.dispatchEvent(dragDuringPan);
    fixture.detectChanges();
    expect(dragDuringPan.defaultPrevented).toBe(true);
    expect(image.style.transform).toBe(pannedTransform);

    pointer('pointerup', 130);
    stage.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    fixture.detectChanges();
    expect(element.querySelector<HTMLDialogElement>('.lightbox')!.open).toBe(true);
  });

  it('keeps the lightbox arrows fixed outside the stage for landscape and portrait photos', async () => {
    const portraitPhoto = {
      ...secondPhoto,
      id: 10,
      url: 'https://upload.wikimedia.org/wikipedia/commons/hoatzin.jpg',
    } as AnimalImage;
    const { element, settle } = await setup([photo, portraitPhoto]);
    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    await settle();

    const viewer = element.querySelector<HTMLElement>('.lightbox-viewer')!;
    const stage = element.querySelector<HTMLElement>('.lightbox-stage')!;
    const image = element.querySelector<HTMLImageElement>('.lightbox-image')!;
    const close = element.querySelector<HTMLButtonElement>('.lightbox-close')!;
    const previous = element.querySelector<HTMLButtonElement>('.lightbox-arrow.previous')!;
    const next = element.querySelector<HTMLButtonElement>('.lightbox-arrow.next')!;
    const bounds = (item: HTMLElement) => {
      const { x, y, width, height } = item.getBoundingClientRect();
      return [x, y, width, height];
    };
    const landscapeArrows = [bounds(previous), bounds(next)];
    const landscapeClose = bounds(close);

    expect(viewer.contains(stage)).toBe(true);
    expect(viewer.firstElementChild).toBe(close);
    expect(viewer.contains(close)).toBe(true);
    expect(stage.contains(close)).toBe(false);
    expect(close.closest('.lightbox-photo-frame')).toBeNull();
    expect(viewer.contains(previous)).toBe(true);
    expect(viewer.contains(next)).toBe(true);
    expect(stage.contains(previous)).toBe(false);
    expect(stage.contains(next)).toBe(false);
    expect(previous.closest('.lightbox-photo-frame')).toBeNull();
    expect(next.closest('.lightbox-photo-frame')).toBeNull();
    expect(getComputedStyle(viewer).display).toBe('grid');
    expect(getComputedStyle(viewer).gridTemplateColumns).toContain('70rem');
    expect(getComputedStyle(close).gridColumn).toBe('3');
    expect(getComputedStyle(close).gridRow).toBe('1');
    expect(getComputedStyle(close).alignSelf).toBe('start');
    expect(getComputedStyle(close).minWidth).toBe('48px');
    expect(getComputedStyle(close).minHeight).toBe('48px');
    expect(getComputedStyle(close).borderTopWidth).toBe('0px');
    expect(getComputedStyle(close).borderRadius).not.toBe('50%');
    expect(close.classList.contains('photo-nav-arrow')).toBe(false);
    expect(close.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    for (const control of [previous, next]) {
      expect(getComputedStyle(control).minWidth).toBe('48px');
      expect(getComputedStyle(control).minHeight).toBe('48px');
      expect(getComputedStyle(control).borderTopWidth).toBe('0px');
      expect(getComputedStyle(control).borderRadius).not.toBe('50%');
      expect(control.classList.contains('photo-nav-arrow')).toBe(false);
      expect(control.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    }
    expect(getComputedStyle(stage).width).toBe('100%');
    expect(getComputedStyle(stage).height).toBe('100%');
    expect(getComputedStyle(image).objectFit).toBe('contain');
    expect(getComputedStyle(image).position).toBe('absolute');

    next.click();
    await settle();
    expect(element.querySelector<HTMLImageElement>('.lightbox-image')?.getAttribute('src')).toBe(
      portraitPhoto.url,
    );
    const portraitArrows = [bounds(previous), bounds(next)];
    const portraitClose = element.querySelector<HTMLButtonElement>('.lightbox-close')!;
    const portraitCloseBounds = bounds(portraitClose);
    expect(portraitClose).toBe(close);
    expect(portraitCloseBounds).toEqual(landscapeClose);
    if (landscapeClose.some(Boolean) && portraitCloseBounds.some(Boolean)) {
      const closeRect = close.getBoundingClientRect();
      const nextRect = next.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const imageRect = image.getBoundingClientRect();
      expect(Math.abs(closeRect.left - nextRect.left)).toBeLessThanOrEqual(1);
      expect(Math.abs(closeRect.top - stageRect.top)).toBeLessThanOrEqual(1);
      expect(closeRect.top).toBeGreaterThan(0);
      const overlapsX = closeRect.left < imageRect.right && closeRect.right > imageRect.left;
      const overlapsY = closeRect.top < imageRect.bottom && closeRect.bottom > imageRect.top;
      expect(overlapsX && overlapsY).toBe(false);
    }
    if (landscapeArrows.flat().some(Boolean) || portraitArrows.flat().some(Boolean)) {
      expect(portraitArrows).toEqual(landscapeArrows);
    }
  });

  it('shares wraparound navigation and the counter with the page gallery', async () => {
    const { element, settle } = await setup([photo, secondPhoto, thirdPhoto]);
    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    await settle();
    const counter = () => element.querySelector('.gallery-counter')?.textContent?.trim();
    const dialogCounter = () => element.querySelector('.photo-nav-counter')?.textContent?.trim();
    const nextButton = element.querySelector<HTMLButtonElement>('.lightbox-arrow.next')!;
    const next = () => element.querySelector<HTMLButtonElement>('.lightbox-arrow.next')!.click();
    const previous = () =>
      element.querySelector<HTMLButtonElement>('.lightbox-arrow.previous')!.click();
    const toolbar = element.querySelector<HTMLElement>('.lightbox-toolbar')!;
    const stage = element.querySelector<HTMLElement>('.lightbox-stage')!;
    const viewer = element.querySelector<HTMLElement>('.lightbox-viewer')!;
    const image = element.querySelector<HTMLImageElement>('.lightbox-image')!;

    expect(toolbar.contains(nextButton)).toBe(false);
    expect(viewer.contains(nextButton)).toBe(true);
    expect(stage.contains(nextButton)).toBe(false);
    expect(nextButton.closest('.lightbox-photo-frame')).toBeNull();
    expect(stage.querySelector('.lightbox-image')).toBe(image);
    expect(element.querySelector('.lightbox-toolbar .photo-nav-counter')).not.toBeNull();
    expect(element.querySelector('.lightbox-toolbar .lightbox-zoom')).not.toBeNull();
    expect(element.querySelector('.lightbox-toolbar .lightbox-zoom-level')).not.toBeNull();
    expect(element.querySelector('.lightbox-toolbar .lightbox-zoom-reset')).not.toBeNull();
    expect(nextButton.classList.contains('btn')).toBe(false);
    expect(nextButton.classList.contains('btn-secondary')).toBe(false);
    expect(nextButton.classList.contains('photo-nav-arrow')).toBe(false);
    const lightboxCounter = element.querySelector<HTMLElement>('.photo-nav-counter')!;
    expect(lightboxCounter.classList.contains('photo-nav-counter')).toBe(true);
    expect(lightboxCounter.classList.contains('btn')).toBe(false);
    expect(lightboxCounter.classList.contains('btn-secondary')).toBe(false);
    expect(lightboxCounter.classList.contains('btn-sm')).toBe(false);

    expect(counter()).toBe('1 / 3');
    expect(dialogCounter()).toBe('1 / 3');

    Object.defineProperties(stage, {
      clientWidth: { configurable: true, value: 600 },
      clientHeight: { configurable: true, value: 400 },
    });
    Object.defineProperties(image, {
      clientWidth: { configurable: true, value: 600 },
      clientHeight: { configurable: true, value: 400 },
    });
    element.querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Zoom in"]')!.click();
    await settle();
    const pointer = (type: string, x: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperties(event, {
        pointerId: { value: 4 },
        pointerType: { value: 'mouse' },
        clientX: { value: x },
        clientY: { value: 100 },
      });
      nextButton.dispatchEvent(event);
    };
    const transformBeforeArrowDrag = image.style.transform;
    pointer('pointerdown', 100);
    pointer('pointermove', 140);
    pointer('pointerup', 140);
    await settle();
    expect(image.style.transform).toBe(transformBeforeArrowDrag);

    next();
    await settle();
    expect(element.querySelector('.lightbox-image')?.getAttribute('src')).toBe(secondPhoto.url);
    expect(element.querySelector('.lightbox-caption')?.textContent).toContain(secondPhoto.caption);
    expect(element.querySelector('.lightbox-credit')?.textContent?.trim()).toBe(
      'Credit: Forest photographer, CC BY-SA 4.0',
    );
    expect(counter()).toBe('2 / 3');
    next();
    await settle();
    next();
    await settle();
    expect(counter()).toBe('1 / 3');
    previous();
    await settle();
    expect(element.querySelector('.lightbox-image')?.getAttribute('src')).toBe(thirdPhoto.url);
    expect(counter()).toBe('3 / 3');
    element.querySelector<HTMLButtonElement>('.lightbox-close')!.click();
    await settle();
    expect(element.querySelector('.hero-image')?.getAttribute('src')).toBe(thirdPhoto.url);
  });

  it('hides lightbox navigation for one image and preserves zoom on a no-op next', async () => {
    const { fixture, element } = await setup([photo]);
    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    fixture.detectChanges();

    const viewer = element.querySelector<HTMLElement>('.lightbox-viewer')!;
    const close = element.querySelector<HTMLButtonElement>('.lightbox-close')!;
    expect(viewer.firstElementChild).toBe(close);
    expect(element.querySelector('.lightbox-arrow')).toBeNull();
    expect(element.querySelector('.photo-nav-counter')).toBeNull();
    element.querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Zoom in"]')!.click();
    fixture.detectChanges();
    fixture.componentInstance.showNextImage();
    fixture.detectChanges();
    expect(element.querySelector('.lightbox-zoom-level')?.textContent?.trim()).toBe('1.25×');
    expect(
      element.querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Zoom out"]')!.disabled,
    ).toBe(false);
    element.querySelector<HTMLButtonElement>('.lightbox-zoom-reset')!.click();
    fixture.detectChanges();
    expect(
      element.querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Zoom out"]')!.disabled,
    ).toBe(true);
    expect(element.querySelector<HTMLButtonElement>('.lightbox-zoom-reset')!.disabled).toBe(true);
  });

  it('supports wheel and drag zoom, zoom limits, and double-click reset', async () => {
    const { fixture, element } = await setup([photo]);
    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    fixture.detectChanges();
    const stage = element.querySelector<HTMLElement>('.lightbox-stage')!;
    const image = element.querySelector<HTMLImageElement>('.lightbox-image')!;
    Object.defineProperties(stage, {
      clientWidth: { configurable: true, value: 600 },
      clientHeight: { configurable: true, value: 400 },
    });
    Object.defineProperties(image, {
      clientWidth: { configurable: true, value: 800 },
      clientHeight: { configurable: true, value: 600 },
    });
    const pointer = (type: string, x: number, y: number) => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: 'mouse' },
        clientX: { value: x },
        clientY: { value: y },
      });
      return event;
    };

    const wheel = new WheelEvent('wheel', { deltaY: -1, bubbles: true, cancelable: true });
    stage.dispatchEvent(wheel);
    fixture.detectChanges();
    expect(wheel.defaultPrevented).toBe(true);
    expect(element.querySelector('.lightbox-zoom-level')?.textContent?.trim()).toBe('1.25×');
    stage.dispatchEvent(pointer('pointerdown', 100, 100));
    stage.dispatchEvent(pointer('pointermove', 150, 120));
    fixture.detectChanges();
    expect(image.style.transform).toContain('translate(50px, 20px)');

    for (let index = 0; index < 12; index++) {
      element.querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Zoom in"]')!.click();
    }
    fixture.detectChanges();
    expect(element.querySelector('.lightbox-zoom-level')?.textContent?.trim()).toBe('4×');
    expect(
      element.querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Zoom in"]')!.disabled,
    ).toBe(true);

    stage.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('.lightbox-zoom-level')?.textContent?.trim()).toBe('1×');
    stage.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('.lightbox-zoom-level')?.textContent?.trim()).toBe('2×');
  });

  it('handles slow touch drags and does not count canceled touches as taps', async () => {
    const { fixture, element } = await setup([photo]);
    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    fixture.detectChanges();
    const stage = element.querySelector<HTMLElement>('.lightbox-stage')!;
    const image = element.querySelector<HTMLImageElement>('.lightbox-image')!;
    Object.defineProperties(stage, {
      clientWidth: { configurable: true, value: 600 },
      clientHeight: { configurable: true, value: 400 },
    });
    Object.defineProperties(image, {
      clientWidth: { configurable: true, value: 600 },
      clientHeight: { configurable: true, value: 400 },
    });
    const touch = (type: string, x: number) => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperties(event, {
        pointerId: { value: 1 },
        pointerType: { value: 'touch' },
        clientX: { value: x },
        clientY: { value: 100 },
      });
      stage.dispatchEvent(event);
    };

    element.querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Zoom in"]')!.click();
    touch('pointerdown', 100);
    touch('pointermove', 104);
    touch('pointermove', 108);
    touch('pointermove', 112);
    touch('pointerup', 112);
    fixture.detectChanges();
    expect(image.style.transform).not.toContain('translate(0px, 0px)');

    element.querySelector<HTMLButtonElement>('.lightbox-zoom-reset')!.click();
    touch('pointerdown', 100);
    touch('pointercancel', 100);
    touch('pointerdown', 100);
    touch('pointerup', 100);
    fixture.detectChanges();
    expect(element.querySelector('.lightbox-zoom-level')?.textContent?.trim()).toBe('1×');
  });

  it('supports pinch and double-tap zoom on the image stage', async () => {
    const { fixture, element } = await setup([photo]);
    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    fixture.detectChanges();
    const stage = element.querySelector<HTMLElement>('.lightbox-stage')!;
    const touch = (type: string, id: number, x: number) => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperties(event, {
        pointerId: { value: id },
        pointerType: { value: 'touch' },
        clientX: { value: x },
        clientY: { value: 100 },
      });
      stage.dispatchEvent(event);
    };
    const level = () => element.querySelector('.lightbox-zoom-level')?.textContent?.trim();

    touch('pointerdown', 1, 100);
    touch('pointerdown', 2, 200);
    for (let step = 1; step <= 5; step++) touch('pointermove', 2, 200 + step * 0.4);
    fixture.detectChanges();
    expect(level()).toBe('1.02×');
    touch('pointermove', 2, 250);
    fixture.detectChanges();
    expect(level()).toBe('1.5×');
    touch('pointerup', 2, 250);
    touch('pointerup', 1, 100);
    element.querySelector<HTMLButtonElement>('.lightbox-zoom-reset')!.click();
    touch('pointerdown', 1, 100);
    touch('pointerup', 1, 100);
    touch('pointerdown', 1, 100);
    touch('pointerup', 1, 100);
    fixture.detectChanges();
    expect(level()).toBe('2×');
    touch('pointerdown', 1, 100);
    touch('pointerup', 1, 100);
    touch('pointerdown', 1, 100);
    touch('pointerup', 1, 100);
    fixture.detectChanges();
    expect(level()).toBe('1×');
  });

  it('uses lightbox keyboard controls only while open and ignores form controls', async () => {
    const { fixture, element, settle } = await setup([photo, secondPhoto]);
    const gallery = element.querySelector<HTMLElement>('.hero')!;
    const counter = () => element.querySelector('.gallery-counter')?.textContent?.trim();
    gallery.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle();
    expect(counter()).toBe('2 / 2');

    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    await settle();
    const dialog = element.querySelector<HTMLElement>('.lightbox')!;
    const input = document.createElement('input');
    dialog.append(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle();
    expect(counter()).toBe('2 / 2');
    input.remove();

    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle();
    expect(counter()).toBe('1 / 2');
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: '+', shiftKey: true, bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('.lightbox-zoom-level')?.textContent?.trim()).toBe('1.25×');
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: '-', bubbles: true }));
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: '0', bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('.lightbox-zoom-level')?.textContent?.trim()).toBe('1×');
  });

  it('hides image credit when attribution is missing', async () => {
    const { element } = await setup([{ ...photo, attribution: null, sourcePageUrl: null }]);

    expect(element.querySelector('.hero .image-credit')).toBeNull();
  });

  it('moves expanded details below the intro and keeps the button in the text column', async () => {
    const { element, settle } = await setup([photo]);
    const text = element.querySelector('.intro .intro-text') as HTMLElement;

    expect(text.querySelector('.detail-header h2')?.textContent).toContain('Okapi');
    expect(text.querySelector('.facts .fact dt')?.textContent).toContain('IUCN status');
    expect(text.querySelector('.facts .fact .status')?.tagName).toBe('SPAN');
    expect(text.querySelector('.facts .fact .status')?.closest('a')).toBeNull();
    expect(text.querySelector('.more')?.textContent).toContain('More details');

    (text.querySelector('.more') as HTMLButtonElement).click();
    await settle();

    const details = element.querySelector<HTMLElement>('.more-details')!;
    expect(details.closest('.intro')).toBeNull();
    expect(details.querySelector('.facts.extra')?.textContent).toContain('Giraffidae');
  });
});

describe('AnimalDetail while locked', () => {
  it('hides Edit and Delete but keeps Back', async () => {
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        {
          provide: AnimalService,
          useValue: { getById: vi.fn(() => of(okapi)), getImages: vi.fn(() => of([])) },
        },
        {
          provide: AdminKeyService,
          useValue: { key: signal(null), unlocked: signal(false), role: signal('none') },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const actions = (fixture.nativeElement as HTMLElement).querySelector('.actions')!;

    expect(actions.querySelector('.edit')).toBeNull();
    expect(actions.querySelector('.delete')).toBeNull();
    expect(actions.querySelectorAll('a, button').length).toBeGreaterThan(0);
  });
});

describe('AnimalDetail facts', () => {
  async function setup(animal: Animal) {
    const unlocked = signal(true);
    const service = {
      getById: vi.fn(() => of(animal)),
      getImages: vi.fn(() => of([])),
    };
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: service },
        {
          provide: AdminKeyService,
          useValue: { key: signal('key'), unlocked, role: signal('admin') },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await settle();
    return { fixture, element, settle, unlocked };
  }

  it('does not repeat a scientific name that matches the common name', async () => {
    const { element } = await setup({
      ...okapi,
      commonName: 'Panthera leo',
      scientificName: ' panthera   LEO ',
    });

    expect(
      element.querySelector('.detail-header h2')?.classList.contains('is-scientific-title'),
    ).toBe(true);
    expect(element.querySelector('.detail-header .sci')).toBeNull();
  });

  it('hides an empty lifespan from visitors and key holders', async () => {
    const { element, settle, unlocked } = await setup({
      ...okapi,
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
    });
    const lifespan = () =>
      Array.from(element.querySelectorAll('.stats-grid .fact')).find(
        (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Lifespan',
      );

    unlocked.set(false);
    await settle();
    expect(lifespan()).toBeUndefined();
    expect(element.querySelector('.stats-grid')?.textContent).not.toContain('Unknown');

    unlocked.set(true);
    await settle();
    expect(lifespan()).toBeUndefined();
  });

  it('shows real lifespan', async () => {
    const { element } = await setup(okapi);

    const lifespan = Array.from(element.querySelectorAll('.facts .fact')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Lifespan',
    );
    expect(lifespan?.textContent).toContain('years');
  });

  it.each([
    { rangeKind: 'foundIn' as const, expected: 'Found in Madagascar' },
    { rangeKind: 'endemicTo' as const, expected: 'Endemic to Madagascar' },
  ])('renders the public range sentence for $rangeKind', async ({ rangeKind, expected }) => {
    const { element, settle } = await setup({
      ...okapi,
      rangeRegion: 'Madagascar',
      rangeKind,
      dangerLevel: 'Dangerous',
      activityPattern: 'Nocturnal',
      skittishness: 'High',
      handlingOk: false,
    });

    (element.querySelector('.more') as HTMLButtonElement).click();
    await settle();

    const range = element.querySelector<HTMLElement>('.more-details .fact.extra-wide')!;
    expect(range.querySelector('dt')?.textContent?.trim()).toBe('Range');
    expect(range.querySelector('dt')?.classList).toContain('visually-hidden');
    expect(range.querySelector('dd')?.textContent?.trim()).toBe(expected);
    expect(element.querySelector('.more-details')?.textContent).not.toMatch(
      /Dangerous|Nocturnal|Skittishness|Gentle handling/u,
    );
  });

  it('keeps the visible range label for legacy animals without a kind', async () => {
    const { element, settle } = await setup({ ...okapi, rangeRegion: 'Peru', rangeKind: null });

    (element.querySelector('.more') as HTMLButtonElement).click();
    await settle();

    const range = element.querySelector<HTMLElement>('.more-details .fact.extra-wide')!;
    expect(range.querySelector('dt')?.classList).not.toContain('visually-hidden');
    expect(range.querySelector('dd')?.textContent?.trim()).toBe('Peru');
  });

  it('shows a one-sided leg span to visitors', async () => {
    const spider = {
      ...okapi,
      taxonomicClass: 'invertebrate',
      legSpanMmMin: null,
      legSpanMmMax: 300,
    };
    const { element, settle, unlocked } = await setup(spider);
    unlocked.set(false);
    await settle();
    const legSpan = Array.from(element.querySelectorAll('.stats-grid .fact')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Leg span',
    );

    expect(legSpan?.querySelector('dd')?.textContent?.trim()).toBe('up to 30 cm');
  });

  it('shows zero as a populated leg span for visitors', async () => {
    const { element, settle, unlocked } = await setup({
      ...okapi,
      taxonomicClass: 'invertebrate',
      legSpanMmMin: 0,
      legSpanMmMax: 0,
    });
    unlocked.set(false);
    await settle();
    const legSpan = Array.from(element.querySelectorAll('.stats-grid .fact')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Leg span',
    );

    expect(legSpan?.querySelector('dd')?.textContent?.trim()).toBe('0 mm');
  });

  it('hides empty leg span from visitors and invertebrate key holders', async () => {
    const { element, settle, unlocked } = await setup({
      ...okapi,
      taxonomicClass: '  InVeRtEbRaTe ',
      legSpanMmMin: null,
      legSpanMmMax: null,
    });
    const legSpan = () =>
      Array.from(element.querySelectorAll('.stats-grid .fact')).find(
        (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Leg span',
      );

    unlocked.set(false);
    await settle();
    expect(legSpan()).toBeUndefined();

    unlocked.set(true);
    await settle();
    expect(legSpan()).toBeUndefined();
  });

  it('does not show an empty leg span placeholder for a mammal key holder', async () => {
    const { element, settle, unlocked } = await setup({
      ...okapi,
      legSpanMmMin: null,
      legSpanMmMax: null,
    });
    unlocked.set(true);
    await settle();

    expect(
      Array.from(element.querySelectorAll('.stats-grid .fact')).find(
        (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Leg span',
      ),
    ).toBeUndefined();
  });

  it('shows a populated leg span on a mammal to visitors and key holders', async () => {
    const { element, settle, unlocked } = await setup({
      ...okapi,
      legSpanMmMin: null,
      legSpanMmMax: 300,
    });
    const legSpan = () =>
      Array.from(element.querySelectorAll('.stats-grid .fact')).find(
        (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Leg span',
      );

    unlocked.set(false);
    await settle();
    expect(legSpan()?.querySelector('dd')?.textContent?.trim()).toBe('up to 30 cm');

    unlocked.set(true);
    await settle();
    expect(legSpan()?.querySelector('dd')?.textContent?.trim()).toBe('up to 30 cm');
  });

  it('shows a 25-month lifespan in month units', async () => {
    const monthAnimal = await setup({ ...okapi, lifespanMonthsMin: 25, lifespanMonthsMax: 25 });
    expect(monthAnimal.element.querySelector('.facts')?.textContent).toContain('25 months');
  });

  it('shows an exactly representable 50.4-month lifespan in year units', async () => {
    const animal = await setup({ ...okapi, lifespanMonthsMin: null, lifespanMonthsMax: 50.4 });
    const facts = animal.element.querySelector('.facts')?.textContent;

    expect(facts).toContain('up to 4.2 years');
    expect(facts).not.toContain('50.4 months');
  });

  it('hides empty measurements from visitors and key holders', async () => {
    const { element, settle, unlocked } = await setup({
      ...okapi,
      heightMmMin: null,
      heightMmMax: null,
      weightGramsMin: null,
      weightGramsMax: null,
    });

    const fact = (label: string) =>
      Array.from(element.querySelectorAll('.stats-grid .fact')).find(
        (item) => item.querySelector('dt')?.textContent?.trim() === label,
      );

    expect(fact('Shoulder height')).toBeUndefined();
    expect(fact('Weight')).toBeUndefined();

    unlocked.set(false);
    await settle();
    expect(fact('Shoulder height')).toBeUndefined();
    expect(fact('Weight')).toBeUndefined();
    expect(fact('Body length')).not.toBeUndefined();
  });

  it('hides class-unsupported wingspan and labels non-mammal height as Height', async () => {
    const { element } = await setup({
      ...okapi,
      taxonomicClass: 'reptile',
      wingspanMmMin: null,
      wingspanMmMax: null,
      heightMmMin: 700,
      heightMmMax: 900,
      unknownFacts: ['wingspan'],
    });
    const labels = Array.from(element.querySelectorAll('.stats-grid dt')).map((dt) =>
      dt.textContent?.trim(),
    );

    expect(labels).not.toContain('Wingspan');
    expect(labels).toContain('Height');
    expect(labels).not.toContain('Shoulder height');
  });

  it('shows filled moth stats and hides empty stats for visitors and key holders', async () => {
    const moth = {
      ...okapi,
      iucnStatus: 'not evaluated',
      lengthMmMin: null,
      lengthMmMax: null,
      wingspanMmMin: 40,
      wingspanMmMax: 50,
      heightMmMin: null,
      heightMmMax: null,
      weightGramsMin: null,
      weightGramsMax: null,
      lifespanMonthsMin: 12,
      lifespanMonthsMax: 12,
      habitatTypes: ['forest'],
    };
    const { element, settle, unlocked } = await setup(moth);
    const facts = () => element.querySelector('.stats-grid');
    const fact = (label: string) =>
      Array.from(element.querySelectorAll('.stats-grid .fact')).find(
        (item) => item.querySelector('dt')?.textContent?.trim() === label,
      );
    const labels = () =>
      Array.from(element.querySelectorAll('.stats-grid dt')).map((dt) => dt.textContent?.trim());

    unlocked.set(false);
    await settle();
    expect(labels()).toEqual(['IUCN status', 'Wingspan', 'Lifespan', 'Habitat']);
    expect(facts()?.textContent).toContain('Not evaluated');
    expect(facts()?.textContent).not.toContain('Unknown');

    unlocked.set(true);
    await settle();
    expect(labels()).toEqual(['IUCN status', 'Wingspan', 'Lifespan', 'Habitat']);
    expect(fact('IUCN status')?.classList.contains('is-empty')).toBe(false);
    expect(fact('IUCN status')?.textContent).toContain('Not evaluated');
  });

  it('renders only the IUCN tile when all other visitor stats are empty', async () => {
    const { element, unlocked, settle } = await setup({
      ...okapi,
      iucnStatus: 'not evaluated',
      lengthMmMin: null,
      lengthMmMax: null,
      wingspanMmMin: null,
      wingspanMmMax: null,
      heightMmMin: null,
      heightMmMax: null,
      weightGramsMin: null,
      weightGramsMax: null,
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
      habitatTypes: [],
    });
    unlocked.set(false);
    await settle();
    const grid = element.querySelector('.stats-grid');

    expect(grid).not.toBeNull();
    expect(grid?.querySelectorAll('.fact')).toHaveLength(1);
    expect(grid?.textContent).toContain('Not evaluated');
    expect(grid?.textContent).not.toContain('Unknown');
  });

  it('omits empty visitor measurements and does not restore them for key holders', async () => {
    const { element, unlocked, settle } = await setup({
      ...okapi,
      iucnStatus: null,
      lengthMmMin: null,
      lengthMmMax: null,
      wingspanMmMin: null,
      wingspanMmMax: null,
      heightMmMin: null,
      heightMmMax: null,
      weightGramsMin: null,
      weightGramsMax: null,
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
      habitatTypes: [],
    });
    unlocked.set(false);
    await settle();
    const more = element.querySelector('.more');

    expect(element.querySelector('.stats-grid')).toBeNull();
    expect(more).not.toBeNull();
    expect(more?.previousElementSibling?.classList.contains('stats-grid')).toBe(false);

    unlocked.set(true);
    await settle();
    const facts = Array.from(element.querySelectorAll('.stats-grid .fact'));

    expect(
      Array.from(element.querySelectorAll('.stats-grid dt')).map((dt) => dt.textContent?.trim()),
    ).toEqual(['IUCN status']);
    expect(facts).toHaveLength(1);
    expect(facts.filter((fact) => fact.classList.contains('is-empty'))).toHaveLength(1);
    expect(facts.map((fact) => fact.querySelector('dd')?.textContent?.trim())).toEqual([
      'Not filled in',
    ]);
  });

  it('keeps one-sided measurement ranges visible to visitors', async () => {
    const ranges = await setup({
      ...okapi,
      iucnStatus: null,
      lengthMmMin: 0,
      lengthMmMax: null,
      wingspanMmMin: null,
      wingspanMmMax: null,
      heightMmMin: null,
      heightMmMax: null,
      weightGramsMin: null,
      weightGramsMax: 1500,
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
      habitatTypes: [],
    });
    const fact = (element: HTMLElement, label: string) =>
      Array.from(element.querySelectorAll('.stats-grid .fact')).find(
        (item) => item.querySelector('dt')?.textContent?.trim() === label,
      );

    ranges.unlocked.set(false);
    await ranges.settle();
    expect(fact(ranges.element, 'Body length')?.querySelector('dd')?.textContent).toContain(
      'at least 0 mm',
    );
    expect(fact(ranges.element, 'Weight')?.querySelector('dd')?.textContent).toContain(
      'up to 1.5 kg',
    );
  });

  it('keeps a zero measurement visible to visitors', async () => {
    const zero = await setup({
      ...okapi,
      iucnStatus: null,
      lengthMmMin: 0,
      lengthMmMax: 0,
      wingspanMmMin: null,
      wingspanMmMax: null,
      heightMmMin: null,
      heightMmMax: null,
      weightGramsMin: null,
      weightGramsMax: null,
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
      habitatTypes: [],
    });
    const fact = (element: HTMLElement, label: string) =>
      Array.from(element.querySelectorAll('.stats-grid .fact')).find(
        (item) => item.querySelector('dt')?.textContent?.trim() === label,
      );

    zero.unlocked.set(false);
    await zero.settle();
    expect(fact(zero.element, 'Body length')?.querySelector('dd')?.textContent?.trim()).toBe(
      '0 mm',
    );
  });

  it('shows shoulder height when it is filled', async () => {
    const { element, settle } = await setup(okapi);

    (element.querySelector('.more') as HTMLButtonElement).click();
    await settle();

    const stats = element.querySelector('.stats-grid')?.textContent;
    expect(stats).toContain('Shoulder height');
    expect(stats).toContain('1.4–1.7 m');
  });

  it('keeps length, wingspan, height and habitat chips in the flat stats without duplicates', async () => {
    const { element, settle } = await setup({
      ...okapi,
      wingspanMmMin: 2250,
      wingspanMmMax: 2870,
      habitatTypes: ['ocean', 'freshwater'],
    });
    const labels = (selector: string) =>
      Array.from(element.querySelectorAll(`${selector} dt`)).map((item) =>
        item.textContent?.trim(),
      );

    expect(labels('.stats-grid')).toEqual([
      'IUCN status',
      'Body length',
      'Wingspan',
      'Shoulder height',
      'Weight',
      'Lifespan',
      'Habitat',
    ]);
    expect(
      Array.from(element.querySelectorAll('.habitat-chip')).map((chip) => chip.textContent?.trim()),
    ).toEqual(['Ocean', 'Freshwater']);
    expect(
      Array.from(element.querySelectorAll('.habitat-chip')).map((chip) =>
        chip.getAttribute('href'),
      ),
    ).toEqual(['/animals?habitat=ocean', '/animals?habitat=freshwater']);

    (element.querySelector('.more') as HTMLButtonElement).click();
    await settle();
    expect(labels('.facts.extra')).not.toContain('Body length');
    expect(labels('.facts.extra')).not.toContain('Wingspan');
    expect(labels('.facts.extra')).not.toContain('Shoulder height');
  });

  it('links range-area chips to the filtered list', async () => {
    const { element } = await setup({ ...okapi, rangeAreas: ['africa', 'indian ocean'] });
    const chips = Array.from(
      element.querySelectorAll<HTMLAnchorElement>('.stat-regions .habitat-chip'),
    );

    expect(chips.map((chip) => chip.textContent?.trim())).toEqual(['Africa', 'Indian Ocean']);
    expect(chips.map((chip) => chip.getAttribute('href'))).toEqual([
      '/animals?range=africa',
      '/animals?range=indian%20ocean',
    ]);
  });

  it('sets the animal share title, description and Open Graph tags', async () => {
    const { fixture } = await setup({
      ...okapi,
      profile: 'A forest giraffe with zebra stripes on its legs.',
      thumbnailUrl: 'https://upload.wikimedia.org/okapi.jpg',
    });
    const meta = TestBed.inject(Meta);

    expect(document.title).toBe('Okapi · Unusual Animals');
    expect(meta.getTag('name="description"')?.content).toBe(
      'A forest giraffe with zebra stripes on its legs.',
    );
    expect(meta.getTag('property="og:title"')?.content).toBe('Okapi · Unusual Animals');
    expect(meta.getTag('property="og:url"')?.content).toContain('/animals/2');
    expect(meta.getTag('property="og:image:width"')).toBeNull();
    expect(meta.getTag('property="og:image:height"')).toBeNull();

    fixture.destroy();
    expect(document.title).toBe('Unusual Animals');
    expect(meta.getTag('property="og:title"')?.content).toBe('Unusual Animals');
    expect(meta.getTag('property="og:image:width"')?.content).toBe('1200');
    expect(meta.getTag('property="og:image:height"')?.content).toBe('630');
  });

  it('restores the site share tags when the animal cannot be loaded', async () => {
    const service = {
      getById: vi.fn(() => throwError(() => new Error('not found'))),
      getImages: vi.fn(() => of([])),
    };
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: service },
        {
          provide: AdminKeyService,
          useValue: { key: signal(null), unlocked: signal(false), role: signal('none') },
        },
      ],
    });
    const meta = TestBed.inject(Meta);
    meta.updateTag({ property: 'og:title', content: 'Okapi · Unusual Animals' });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(document.title).toBe('Unusual Animals');
    expect(meta.getTag('property="og:title"')?.content).toBe('Unusual Animals');
    expect(meta.getTag('property="og:image:width"')?.content).toBe('1200');
  });
});

describe('AnimalDetail habitat', () => {
  async function setup(animal: Animal) {
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        {
          provide: AnimalService,
          useValue: { getById: vi.fn(() => of(animal)), getImages: vi.fn(() => of([])) },
        },
        {
          provide: AdminKeyService,
          useValue: { key: signal('key'), unlocked: signal(true), role: signal('admin') },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const fact = (label: string) =>
      Array.from(element.querySelectorAll('.facts .fact'))
        .find((f) => f.querySelector('dt')?.textContent?.trim() === label)
        ?.querySelector('dd')
        ?.textContent?.trim();
    const openDetails = () => {
      (element.querySelector('.more') as HTMLButtonElement).click();
      fixture.detectChanges();
    };
    return { element, fact, openDetails };
  }

  it('shows only habitat chips, not the free-text habitat', async () => {
    const { fact, openDetails, element } = await setup({
      ...okapi,
      habitatTypes: ['forest'],
      habitat: 'Dense tropical rainforest',
    });
    openDetails();
    expect(fact('Habitat')).toBe('Forest');
    expect(element.textContent).not.toContain('Dense tropical rainforest');
  });

  it('hides the Habitat block when no habitat chips are selected', async () => {
    const { fact, openDetails } = await setup({ ...okapi, habitat: 'Dense tropical rainforest' });
    openDetails();
    expect(fact('Habitat')).toBeUndefined();
  });

  it('shows the habitat type when there is no habitat text', async () => {
    const { fact, openDetails } = await setup({ ...okapi, habitatTypes: ['deep sea'] });
    openDetails();
    expect(fact('Habitat')).toBe('Deep sea');
  });

  it('still renders when the animal payload omits habitat types', async () => {
    const { element, fact, openDetails } = await setup({
      ...okapi,
      habitatTypes: undefined as unknown as string[],
      habitat: 'Dense tropical rainforest',
    });
    openDetails();

    expect(element.querySelector('.detail-header h2')?.textContent).toContain('Okapi');
    expect(fact('Habitat')).toBeUndefined();
    expect(element.textContent).not.toContain('Dense tropical rainforest');
  });
});

describe('AnimalDetail IUCN source credit', () => {
  async function setup(animal: Animal) {
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        {
          provide: AnimalService,
          useValue: { getById: vi.fn(() => of(animal)), getImages: vi.fn(() => of([])) },
        },
        {
          provide: AdminKeyService,
          useValue: { key: signal(null), unlocked: signal(false), role: signal('none') },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { element: fixture.nativeElement as HTMLElement, fixture };
  }

  const assessmentUrl = 'https://www.iucnredlist.org/species/22697583/123456789';

  it('shows the full credit and links both the source and status to the assessment', async () => {
    const { element } = await setup({
      ...okapi,
      iucnTaxonId: 22697583,
      iucnStatusSource: 'iucn-red-list',
      iucnAssessmentYear: 2022,
      iucnRedListVersion: '2026-2',
      iucnAssessmentUrl: assessmentUrl,
    });
    const source = element.querySelector<HTMLElement>('.fact-source')!;
    const sourceLink = source.querySelector<HTMLAnchorElement>('a')!;
    const statusLink = element.querySelector<HTMLAnchorElement>('.facts .fact .status')!;

    expect(source.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Source: IUCN Red List (2026-2), assessed 2022',
    );
    expect(sourceLink.getAttribute('href')).toBe(assessmentUrl);
    expect(sourceLink.target).toBe('_blank');
    expect(sourceLink.rel).toBe('noopener noreferrer');
    expect(statusLink.getAttribute('href')).toBe(assessmentUrl);
    expect(statusLink.target).toBe('_blank');
    expect(statusLink.rel).toBe('noopener noreferrer');
    expect(statusLink.getAttribute('aria-label')).toBe('IUCN Red List page');
  });

  it('uses plain text when the assessment URL is missing', async () => {
    const { element } = await setup({
      ...okapi,
      iucnStatusSource: 'iucn-red-list',
      iucnAssessmentYear: 2022,
      iucnRedListVersion: '2026-2',
      iucnAssessmentUrl: null,
    });
    const source = element.querySelector<HTMLElement>('.fact-source')!;

    expect(source.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Source: IUCN Red List (2026-2), assessed 2022',
    );
    expect(source.querySelector('a')).toBeNull();
  });

  it('omits the version when it is empty', async () => {
    const { element } = await setup({
      ...okapi,
      iucnStatusSource: 'iucn-red-list',
      iucnAssessmentYear: 2022,
      iucnRedListVersion: '  ',
      iucnAssessmentUrl: null,
    });

    expect(element.querySelector('.fact-source')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Source: IUCN Red List, assessed 2022',
    );
  });

  it('omits the assessment year when it is unknown', async () => {
    const { element } = await setup({
      ...okapi,
      iucnStatusSource: 'iucn-red-list',
      iucnAssessmentYear: null,
      iucnRedListVersion: '2026-2',
      iucnAssessmentUrl: null,
    });

    expect(element.querySelector('.fact-source')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Source: IUCN Red List (2026-2)',
    );
  });

  it.each([null, 'manual', undefined])('omits the credit for source %s', async (source) => {
    const { element } = await setup({
      ...okapi,
      iucnStatusSource: source,
      iucnAssessmentYear: 2022,
      iucnRedListVersion: '2026-2',
    });

    expect(element.querySelector('.fact-source')).toBeNull();
    expect(element.querySelector('.facts .fact .status')?.tagName).toBe('SPAN');
  });

  it('keeps the existing status markup when all assessment metadata is absent', async () => {
    const { element } = await setup({ ...okapi, iucnStatus: 'endangered' });

    expect(element.querySelector('.fact-source')).toBeNull();
    expect(element.querySelector('.stats-grid .fact .status')).not.toBeNull();
  });

  it('omits the credit when the status is empty', async () => {
    const { element } = await setup({
      ...okapi,
      iucnStatus: '  ',
      iucnStatusSource: 'iucn-red-list',
      iucnAssessmentYear: 2022,
      iucnRedListVersion: '2026-2',
    });

    expect(element.querySelector('.fact-source')).toBeNull();
    expect(element.querySelector('.stats-grid .fact .status')).toBeNull();
    const statusFact = Array.from(element.querySelectorAll('.stats-grid .fact')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'IUCN status',
    );
    expect(statusFact).toBeUndefined();
  });

  it('keeps the taxon page status link when no assessment URL is available', async () => {
    const { element } = await setup({ ...okapi, iucnTaxonId: 22697583 });
    const link = element.querySelector<HTMLAnchorElement>('.facts .fact .status')!;

    expect(link.getAttribute('href')).toBe('https://www.iucnredlist.org/species/22697583');
    expect(link.getAttribute('aria-label')).toBe('IUCN Red List page');
  });

  it.each([
    'javascript:alert(1)',
    'http://www.iucnredlist.org/species/22697583',
    'not-a-url',
    '   ',
  ])('ignores an unsafe assessment URL %s and falls back to the taxon page', async (url) => {
    const { element } = await setup({
      ...okapi,
      iucnTaxonId: 22697583,
      iucnStatusSource: 'iucn-red-list',
      iucnAssessmentYear: 2022,
      iucnRedListVersion: '2026-2',
      iucnAssessmentUrl: url,
    });
    const statusLink = element.querySelector<HTMLAnchorElement>('.facts .fact .status')!;
    const source = element.querySelector<HTMLElement>('.fact-source')!;

    expect(statusLink.getAttribute('href')).toBe('https://www.iucnredlist.org/species/22697583');
    expect(source.querySelector('a')).toBeNull();
    expect(source.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Source: IUCN Red List (2026-2), assessed 2022',
    );
  });

  it('keeps the status as plain text when an unsafe assessment URL has no taxon page', async () => {
    const { element } = await setup({
      ...okapi,
      iucnTaxonId: null,
      iucnAssessmentUrl: 'javascript:alert(1)',
    });

    expect(element.querySelector('.facts .fact .status')?.tagName).toBe('SPAN');
    expect(element.querySelector('.facts .fact a')).toBeNull();
  });

  it('shows a range source and dataset licence below the range sentence', async () => {
    const sourceUrl = 'https://www.mammaldiversity.org/explore.html';
    const { element, fixture } = await setup({
      ...okapi,
      rangeRegion: 'Tanzania',
      rangeKind: 'foundIn',
      factSources: [
        {
          fact: 'range',
          sourceKind: 'dataset',
          datasetKey: 'mdd',
          label: 'Mammal Diversity Database',
          sourceUrl,
          licenceName: 'CC BY 4.0',
          licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
        },
      ],
    });
    element.querySelector<HTMLButtonElement>('.more')?.click();
    fixture.detectChanges();

    const source = element.querySelector<HTMLElement>('.more-details .fact-source')!;
    const link = source.querySelector<HTMLAnchorElement>('a')!;
    expect(source.textContent).toContain('Source:');
    expect(source.textContent).toContain('Mammal Diversity Database');
    expect(source.textContent).toContain('CC BY 4.0');
    expect(link.getAttribute('href')).toBe(sourceUrl);
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(source.querySelector<HTMLAnchorElement>('.range-source-licence')?.href).toBe(
      'https://creativecommons.org/licenses/by/4.0/',
    );
  });

  it('links a range licence from the American licenseUrl field', async () => {
    const { element, fixture } = await setup({
      ...okapi,
      rangeRegion: 'Tanzania',
      rangeKind: 'foundIn',
      factSources: [
        {
          fact: 'range',
          sourceKind: 'dataset',
          datasetKey: 'mdd',
          label: 'Mammal Diversity Database',
          sourceUrl: 'https://www.mammaldiversity.org/explore.html',
          licenseName: 'CC BY 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        },
      ],
    });
    element.querySelector<HTMLButtonElement>('.more')?.click();
    fixture.detectChanges();

    const source = element.querySelector<HTMLElement>('.more-details .fact-source')!;
    expect(source.textContent).toContain('CC BY 4.0');
    expect(source.querySelector<HTMLAnchorElement>('.range-source-licence')?.href).toBe(
      'https://creativecommons.org/licenses/by/4.0/',
    );
  });

  it('still links an http range source and licence URL', async () => {
    const { element, fixture } = await setup({
      ...okapi,
      rangeRegion: 'Tanzania',
      rangeKind: 'foundIn',
      factSources: [
        {
          fact: 'range',
          sourceKind: 'dataset',
          datasetKey: 'mdd',
          label: 'Mammal Diversity Database',
          sourceUrl: 'http://www.mammaldiversity.org/explore.html',
          licenceName: 'CC BY 4.0',
          licenceUrl: 'http://creativecommons.org/licenses/by/4.0/',
        },
      ],
    });
    element.querySelector<HTMLButtonElement>('.more')?.click();
    fixture.detectChanges();

    const source = element.querySelector<HTMLElement>('.more-details .fact-source')!;
    expect(source.querySelector<HTMLAnchorElement>('a')?.href).toBe(
      'http://www.mammaldiversity.org/explore.html',
    );
    expect(source.querySelector<HTMLAnchorElement>('.range-source-licence')?.href).toBe(
      'http://creativecommons.org/licenses/by/4.0/',
    );
  });

  it('shows a plain source label when the source URL and licence are unavailable', async () => {
    const { element, fixture } = await setup({
      ...okapi,
      rangeRegion: 'Tanzania',
      rangeKind: 'foundIn',
      factSources: [
        {
          fact: 'range',
          sourceKind: 'iucn',
          sourceUrl: 'javascript:alert(1)',
        },
      ],
    });
    element.querySelector<HTMLButtonElement>('.more')?.click();
    fixture.detectChanges();

    const source = element.querySelector<HTMLElement>('.more-details .fact-source')!;
    expect(source.textContent).toContain('IUCN Red List');
    expect(source.querySelector('a')).toBeNull();
    expect(source.textContent).not.toContain('Licence');
  });

  it('keeps a dataset licence name without linking an unsafe licence URL', async () => {
    const { element, fixture } = await setup({
      ...okapi,
      rangeRegion: 'Tanzania',
      rangeKind: 'foundIn',
      factSources: [
        {
          fact: 'range',
          sourceKind: 'dataset',
          datasetKey: 'mdd',
          label: 'Mammal Diversity Database',
          sourceUrl: 'https://www.mammaldiversity.org/explore.html',
          licenceName: 'CC BY 4.0',
          licenceUrl: 'javascript:alert(1)',
        },
      ],
    });
    element.querySelector<HTMLButtonElement>('.more')?.click();
    fixture.detectChanges();

    const source = element.querySelector<HTMLElement>('.more-details .fact-source')!;
    expect(source.textContent).toContain('CC BY 4.0');
    expect(source.querySelector('.range-source-licence')?.tagName).toBe('SPAN');
    expect(source.querySelector('a.range-source-licence')).toBeNull();
  });

  it('does not show a range source line when no range source is present', async () => {
    const { element, fixture } = await setup({
      ...okapi,
      rangeRegion: 'Tanzania',
      rangeKind: 'foundIn',
      factSources: [],
    });
    element.querySelector<HTMLButtonElement>('.more')?.click();
    fixture.detectChanges();

    expect(element.querySelector('.more-details .fact-source')).toBeNull();
  });
});
