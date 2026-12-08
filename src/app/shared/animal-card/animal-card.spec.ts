import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { AnimalCard } from './animal-card';
import type { AnimalCardAnimal } from './animal-card';

describe('AnimalCard', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  function setup(patch: Partial<AnimalCardAnimal> = {}) {
    TestBed.configureTestingModule({
      imports: [AnimalCard],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(AnimalCard);
    fixture.componentRef.setInput('animal', {
      id: 7,
      commonName: 'Aye-aye',
      thumbnailUrl:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/example.jpg/500px-example.jpg',
      ...patch,
    });
    fixture.componentRef.setInput('line', 'A complete one-line fact.');
    fixture.detectChanges();
    return fixture;
  }

  it('links the whole card to the animal and uses a decorative image', () => {
    const fixture = setup();
    const link = fixture.nativeElement.querySelector('a.animal-card') as HTMLAnchorElement;
    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    const frame = fixture.nativeElement.querySelector('.image-frame') as HTMLElement;

    expect(link.getAttribute('href')).toBe('/animals/7');
    expect(link.classList.contains('size-row')).toBe(true);
    expect(getComputedStyle(frame).aspectRatio).toBe('4 / 3');
    expect(image.alt).toBe('');
    expect(image.getAttribute('loading')).toBe('lazy');
    expect(image.getAttribute('decoding')).toBe('async');
    expect(image.getAttribute('srcset')).toContain('250w');
    expect(fixture.nativeElement.textContent).toContain('A complete one-line fact.');
  });

  it('keeps hero images lazy unless priority is requested and displays the optional badge and rank', () => {
    const fixture = setup({ scientificName: 'Daubentonia madagascariensis' });
    fixture.componentRef.setInput('size', 'hero');
    fixture.componentRef.setInput('badge', 'CR');
    fixture.componentRef.setInput('badgeStatus', 'critically endangered');
    fixture.componentRef.setInput('rank', 2);
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;

    expect(image.getAttribute('loading')).toBe('lazy');
    expect(image.getAttribute('fetchpriority')).toBeNull();
    expect(fixture.nativeElement.querySelector('.scientific-name')?.textContent).toContain(
      'Daubentonia madagascariensis',
    );
    expect(fixture.nativeElement.querySelector('.card-badge')?.getAttribute('data-status')).toBe(
      'critically endangered',
    );
    expect(fixture.nativeElement.querySelector('.rank')?.textContent).toContain('2');
    expect(fixture.nativeElement.querySelector('.visually-hidden')?.textContent).toContain(
      'Rank 2',
    );
    expect(fixture.nativeElement.querySelector('.size-hero .rank')).not.toBeNull();
  });

  it('renders podium sizes with prominent stats and keeps responsive images lazy', () => {
    const media = {
      src: '/media/3f/example-960.webp',
      srcset: '/media/3f/example-480.webp 480w, /media/3f/example-960.webp 960w',
      width: 960,
      height: 640,
    };
    const fixture = setup({
      thumbnailUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/3f/example.jpg',
      thumbnail: media,
    });
    fixture.componentRef.setInput('size', 'podium-first');
    fixture.componentRef.setInput('rank', 1);
    fixture.componentRef.setInput('stat', 'Up to 512 years');
    fixture.detectChanges();

    const first = fixture.nativeElement.querySelector('a.animal-card') as HTMLAnchorElement;
    const image = first.querySelector('img') as HTMLImageElement;
    expect(first.classList.contains('size-podium-first')).toBe(true);
    expect(first.querySelector('.card-stat')?.textContent).toBe('Up to 512 years');
    expect(first.querySelector('.visually-hidden')?.textContent).toBe('Rank 1');
    expect(image.getAttribute('sizes')).toBe('(max-width: 700px) 100vw, 40vw');
    expect(image.getAttribute('srcset')).toBe(media.srcset);
    expect(image.getAttribute('loading')).toBe('lazy');
    expect(image.getAttribute('fetchpriority')).toBeNull();

    fixture.componentRef.setInput('size', 'podium');
    fixture.componentRef.setInput('rank', 2);
    fixture.detectChanges();

    expect(first.classList.contains('size-podium')).toBe(true);
    expect(first.querySelector('.rank')?.textContent).toBe('2');
    expect(image.getAttribute('sizes')).toBe('(max-width: 700px) 100vw, 30vw');
  });

  it('uses self-hosted media, exact srcsets, dimensions, and priority when requested', () => {
    const thumbnail = {
      src: '/media/3f/example-960.webp',
      srcset: '/media/3f/example-480.webp 480w, /media/3f/example-960.webp 960w',
      width: 960,
      height: 640,
    };
    const fixture = setup({
      thumbnailUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/3f/example.jpg',
      thumbnail,
    });
    fixture.componentRef.setInput('priority', true);
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('.main-photo') as HTMLImageElement;

    expect(image.getAttribute('src')).toBe(thumbnail.src);
    expect(image.getAttribute('srcset')).toBe(thumbnail.srcset);
    expect(image.getAttribute('width')).toBe('960');
    expect(image.getAttribute('height')).toBe('640');
    expect(image.getAttribute('loading')).toBe('eager');
    expect(image.getAttribute('fetchpriority')).toBe('high');
  });

  it('uses absolute self-hosted URLs without rewriting them', () => {
    const thumbnail = {
      src: 'https://photos.example.com/example-960.webp',
      srcset: 'https://photos.example.com/example-960.webp 960w',
      width: 960,
      height: 640,
    };
    const fixture = setup({ thumbnailUrl: 'https://example.org/example.jpg', thumbnail });
    const image = fixture.nativeElement.querySelector('.main-photo') as HTMLImageElement;

    expect(image.getAttribute('src')).toBe(thumbnail.src);
    expect(image.getAttribute('srcset')).toBe(thumbnail.srcset);
    expect(image.getAttribute('width')).toBe('960');
    expect(image.getAttribute('height')).toBe('640');
  });

  it('uses an explicit subtitle and can disable hover lift for list tiles', () => {
    const fixture = setup({ scientificName: 'Daubentonia madagascariensis' });
    fixture.componentRef.setInput('subtitle', 'Family: Daubentoniidae');
    fixture.componentRef.setInput('lift', false);
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a.animal-card') as HTMLAnchorElement;
    expect(link.classList.contains('no-lift')).toBe(true);
    expect(fixture.nativeElement.querySelector('.scientific-name')?.textContent?.trim()).toBe(
      'Family: Daubentoniidae',
    );
  });

  it('uses a blurred backdrop for portrait hero photos', () => {
    const fixture = setup();
    fixture.componentRef.setInput('size', 'hero');
    fixture.detectChanges();
    const frame = fixture.nativeElement.querySelector('.image-frame') as HTMLElement;
    const image = frame.querySelector('.main-photo') as HTMLImageElement;
    Object.defineProperties(image, {
      naturalWidth: { configurable: true, value: 320 },
      naturalHeight: { configurable: true, value: 500 },
    });
    image.dispatchEvent(new Event('load'));
    fixture.detectChanges();

    expect(frame.classList.contains('is-contained-image')).toBe(true);
    expect(image.classList.contains('main-photo')).toBe(true);
    const backdrop = frame.querySelector('.image-backdrop') as HTMLImageElement;
    expect(backdrop.getAttribute('alt')).toBe('');
    expect(backdrop.getAttribute('src')).toBe(image.getAttribute('src'));
    expect(backdrop.getAttribute('loading')).toBe(image.getAttribute('loading'));
    expect(backdrop.getAttribute('fetchpriority')).toBe(image.getAttribute('fetchpriority'));
    expect(
      fixture.nativeElement.querySelector('.card-copy')?.classList.contains('has-portrait-hero'),
    ).toBe(true);
  });

  it('contains extreme row photos over a backdrop and keeps ordinary rows in cover mode', () => {
    const fixture = setup();
    const frame = fixture.nativeElement.querySelector('.image-frame') as HTMLElement;
    const image = frame.querySelector('.main-photo') as HTMLImageElement;
    const loadDimensions = (width: number, height: number) => {
      Object.defineProperties(image, {
        naturalWidth: { configurable: true, value: width },
        naturalHeight: { configurable: true, value: height },
      });
      image.dispatchEvent(new Event('load'));
      fixture.detectChanges();
    };

    loadDimensions(2000, 800);
    expect(frame.classList.contains('is-contained-image')).toBe(true);
    expect(getComputedStyle(image).objectFit).toBe('contain');
    expect(frame.querySelector('.image-backdrop')).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('.card-copy')?.classList.contains('has-portrait-hero'),
    ).toBe(false);

    loadDimensions(844, 1267);
    expect(frame.classList.contains('is-contained-image')).toBe(true);
    expect(frame.querySelector('.image-backdrop')).not.toBeNull();

    loadDimensions(1600, 1000);
    expect(frame.classList.contains('is-contained-image')).toBe(false);
    expect(getComputedStyle(image).objectFit).toBe('cover');
    expect(frame.querySelector('.image-backdrop')).toBeNull();

    loadDimensions(1600, 1200);
    expect(frame.classList.contains('is-contained-image')).toBe(false);
    expect(frame.querySelector('.image-backdrop')).toBeNull();
  });

  it('keeps ordinary heroes in cover while containing wide heroes and tall side images', () => {
    const fixture = setup();
    fixture.componentRef.setInput('size', 'hero');
    fixture.detectChanges();
    const frame = fixture.nativeElement.querySelector('.image-frame') as HTMLElement;
    const image = frame.querySelector('.main-photo') as HTMLImageElement;
    Object.defineProperties(image, {
      naturalWidth: { configurable: true, value: 1600 },
      naturalHeight: { configurable: true, value: 1000 },
    });
    image.dispatchEvent(new Event('load'));
    fixture.detectChanges();
    expect(frame.classList.contains('is-contained-image')).toBe(false);
    expect(
      fixture.nativeElement.querySelector('.card-copy')?.classList.contains('has-portrait-hero'),
    ).toBe(false);
    expect(frame.querySelector('.image-backdrop')).toBeNull();

    Object.defineProperties(image, {
      naturalWidth: { configurable: true, value: 2000 },
      naturalHeight: { configurable: true, value: 800 },
    });
    image.dispatchEvent(new Event('load'));
    fixture.detectChanges();
    expect(frame.classList.contains('is-contained-image')).toBe(true);
    expect(getComputedStyle(image).objectFit).toBe('contain');
    expect(frame.querySelector('.image-backdrop')).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('.card-copy')?.classList.contains('has-portrait-hero'),
    ).toBe(false);

    fixture.componentRef.setInput('size', 'side');
    Object.defineProperties(image, {
      naturalWidth: { configurable: true, value: 320 },
      naturalHeight: { configurable: true, value: 500 },
    });
    image.dispatchEvent(new Event('load'));
    fixture.detectChanges();
    expect(frame.classList.contains('is-contained-image')).toBe(true);
    expect(getComputedStyle(image).objectFit).toBe('contain');
    expect(frame.querySelector('.image-backdrop')).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('.card-copy')?.classList.contains('has-portrait-hero'),
    ).toBe(false);
  });

  it('hides an image after it fails and keeps the card link', () => {
    const fixture = setup();
    const image = fixture.nativeElement.querySelector('.main-photo') as HTMLImageElement;
    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.main-photo')).toBeNull();
    expect(fixture.nativeElement.querySelector('a.animal-card')).not.toBeNull();
  });

  it('falls back from a failed self-hosted image before hiding the original', () => {
    const media = {
      src: '/media/3f/example-960.webp',
      srcset: '/media/3f/example-960.webp 960w',
      width: 960,
      height: 640,
    };
    const fixture = setup({
      thumbnail: media,
    });
    const firstImage = fixture.nativeElement.querySelector('.main-photo') as HTMLImageElement;
    expect(firstImage.getAttribute('src')).toBe(media.src);
    expect(firstImage.getAttribute('srcset')).toBe(media.srcset);
    expect(firstImage.getAttribute('width')).toBe('960');
    expect(firstImage.getAttribute('height')).toBe('640');
    const failImage = () => {
      const image = fixture.nativeElement.querySelector('.main-photo') as HTMLImageElement;
      image.dispatchEvent(new Event('error'));
      fixture.detectChanges();
    };

    failImage();
    expect(
      (fixture.nativeElement.querySelector('.main-photo') as HTMLImageElement).getAttribute('src'),
    ).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/example.jpg/500px-example.jpg',
    );
    failImage();

    expect(fixture.nativeElement.querySelector('.main-photo')).toBeNull();
  });

  it('renders without an image URL', () => {
    const fixture = setup({ thumbnailUrl: null });

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.querySelector('a.animal-card')).not.toBeNull();
  });
});
