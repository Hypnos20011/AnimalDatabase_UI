import { TestBed } from '@angular/core/testing';
import { ImageLightbox, type ImageLightboxImage } from './image-lightbox';

type DialogShim = { showModal?: () => void; close?: () => void };

const photo: ImageLightboxImage = {
  id: 1,
  url: 'https://example.test/okapi.jpg',
  caption: 'Okapi in forest',
  attribution: null,
  sourcePageUrl: null,
  licenseName: null,
  licenseUrl: null,
  media: null,
};

describe('ImageLightbox', () => {
  beforeAll(() => {
    const proto = HTMLDialogElement.prototype as unknown as DialogShim;
    proto.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  afterEach(() => {
    document.body.style.overflow = '';
  });

  async function setup(image: ImageLightboxImage | null = photo) {
    TestBed.configureTestingModule({ imports: [ImageLightbox] });
    const fixture = TestBed.createComponent(ImageLightbox);
    fixture.componentRef.setInput('image', image);
    fixture.componentRef.setInput('animalName', 'Okapi');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const opener = document.createElement('button');
    opener.textContent = 'Open photo';
    document.body.append(opener);
    return {
      fixture,
      lightbox: fixture.componentInstance,
      element,
      opener,
      dialog: element.querySelector<HTMLDialogElement>('dialog.lightbox')!,
    };
  }

  it('does not open when there is no image', async () => {
    const { lightbox, opener, dialog } = await setup(null);
    const originalOverflow = 'clip';
    document.body.style.overflow = originalOverflow;

    lightbox.openFrom(opener);

    expect(dialog.open).toBe(false);
    expect(lightbox.isOpen()).toBe(false);
    expect(document.body.style.overflow).toBe(originalOverflow);
    opener.remove();
  });

  it('restores body scrolling when destroyed while open', async () => {
    const { fixture, lightbox, opener, dialog } = await setup();
    const originalOverflow = 'clip';
    document.body.style.overflow = originalOverflow;

    lightbox.openFrom(opener);
    fixture.detectChanges();

    expect(dialog.open).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');

    fixture.destroy();

    expect(document.body.style.overflow).toBe(originalOverflow);
    opener.remove();
  });

  it('clamps zoom between 1x and 4x', async () => {
    const { fixture, lightbox, opener } = await setup();
    lightbox.openFrom(opener);
    fixture.detectChanges();

    lightbox.zoomOut();
    expect(lightbox.zoom()).toBe(1);

    for (let step = 0; step < 20; step++) lightbox.zoomIn();
    fixture.detectChanges();
    expect(lightbox.zoom()).toBe(4);

    lightbox.resetView();
    expect(lightbox.zoom()).toBe(1);
    opener.remove();
  });
});
