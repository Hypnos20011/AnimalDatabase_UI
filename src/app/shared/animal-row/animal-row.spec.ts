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
  isDomesticated: false,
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
  profile: null,
  thumbnailUrl: 'https://example.test/eagle.jpg',
  createdAt: '2026-10-08T10:00:00',
  updatedAt: '2026-10-08T10:00:00',
} as unknown as Animal;

describe('AnimalRow', () => {
  function setup() {
    TestBed.configureTestingModule({ imports: [AnimalRow], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AnimalRow);
    fixture.componentRef.setInput('animal', animal);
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
  });

  it('shows an accessible decorative placeholder when the row image fails', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.collection-placeholder')?.getAttribute('aria-hidden'),
    ).toBe('true');
  });
});
