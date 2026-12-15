import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { Animal } from '../../animal-model/animal.model';
import { AnimalRow } from './animal-row';

const animal = {
  id: 34,
  commonName: 'Philippine eagle',
  scientificName: 'Pithecophaga jefferyi',
  family: 'Accipitridae',
  taxonomicClass: 'bird',
  lengthMmMin: null,
  lengthMmMax: null,
  weightGramsMin: null,
  weightGramsMax: null,
  lifespanMonthsMin: null,
  lifespanMonthsMax: null,
  iucnStatus: 'critically endangered',
  habitat: 'forest',
  habitatTypes: ['forest'],
  rangeRegion: null,
  dangerLevel: null,
  activityPattern: null,
  skittishness: null,
  handlingOk: null,
  rangeKind: null,
  profile: null,
  thumbnailUrl: 'https://example.test/eagle.jpg',
  createdAt: '2026-10-08T10:00:00',
  updatedAt: '2026-10-08T10:00:00',
} as unknown as Animal;

describe('AnimalRow', () => {
  function setup(value: Animal = animal) {
    TestBed.configureTestingModule({ imports: [AnimalRow], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AnimalRow);
    fixture.componentRef.setInput('animal', value);
    fixture.componentRef.setInput('rank', 3);
    fixture.componentRef.setInput('stat', 'Critically endangered');
    fixture.componentRef.setInput('statStatus', 'critically endangered');
    fixture.componentRef.setInput('subtitle', 'Philippine eagle family');
    fixture.detectChanges();
    return fixture;
  }

  it('renders the linked animal, optional rank, subtitle and status metadata', () => {
    const fixture = setup();
    const link = fixture.nativeElement.querySelector('a.collection-row') as HTMLAnchorElement;
    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;

    expect(link.getAttribute('href')).toBe('/animals/34');
    expect(link.classList.contains('has-rank')).toBe(true);
    expect(fixture.nativeElement.querySelector('.collection-rank')?.textContent?.trim()).toBe('3');
    expect(fixture.nativeElement.querySelector('.collection-name')?.textContent?.trim()).toBe(
      'Philippine eagle',
    );
    expect(fixture.nativeElement.querySelector('.collection-scientific')?.textContent?.trim()).toBe(
      'Philippine eagle family',
    );
    const stat = fixture.nativeElement.querySelector('.collection-stat') as HTMLElement;
    expect(stat.textContent?.trim()).toBe('Critically endangered');
    expect(stat.classList.contains('status')).toBe(true);
    expect(stat.getAttribute('data-status')).toBe('critically endangered');
    expect(image.alt).toBe('');
    expect(image.getAttribute('loading')).toBe('lazy');
    expect(image.getAttribute('decoding')).toBe('async');
    expect(image.getAttribute('sizes')).toBe('72px');
  });

  it('hides a duplicate scientific subtitle and italicizes the name', () => {
    const fixture = setup({
      ...animal,
      commonName: 'Panthera leo',
      scientificName: ' panthera   LEO ',
    });
    fixture.componentRef.setInput('subtitle', 'Panthera leo');
    fixture.detectChanges();

    expect(
      fixture.nativeElement
        .querySelector('.collection-name')
        ?.classList.contains('is-scientific-title'),
    ).toBe(true);
    expect(fixture.nativeElement.querySelector('.collection-scientific')).toBeNull();
  });

  it('shows an accessible decorative placeholder when the row image fails', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(
      fixture.nativeElement
        .querySelector('app-no-photo-placeholder')
        ?.getAttribute('aria-hidden'),
    ).toBe('true');
    expect(fixture.nativeElement.querySelector('app-no-photo-placeholder svg [data-shape="bird"]'))
      .not.toBeNull();
  });

  it('shows the silhouette-only placeholder when the row has no photo URL', () => {
    const fixture = setup({ ...animal, thumbnailUrl: null });

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-no-photo-placeholder')).not.toBeNull();
  });

  it('uses the self-hosted image first, then falls back to the original URL', () => {
    const media = {
      src: '/media/aa/example-960.webp',
      srcset: '/media/aa/example-480.webp 480w, /media/aa/example-960.webp 960w',
      width: 960,
      height: 640,
    };
    const fixture = setup({ ...animal, thumbnail: media });
    const image = () => fixture.nativeElement.querySelector('img') as HTMLImageElement;

    expect(image().getAttribute('src')).toBe(media.src);
    expect(image().getAttribute('srcset')).toBe(media.srcset);
    expect(image().getAttribute('width')).toBe('960');
    expect(image().getAttribute('height')).toBe('640');
    image().dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(image().getAttribute('src')).toBe(animal.thumbnailUrl);
  });
});
