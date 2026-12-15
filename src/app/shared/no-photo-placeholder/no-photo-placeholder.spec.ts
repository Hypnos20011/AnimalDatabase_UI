import { TestBed } from '@angular/core/testing';
import { NoPhotoPlaceholder } from './no-photo-placeholder';

describe('NoPhotoPlaceholder', () => {
  function setup(taxonomicClass: string | null | undefined, size: 'large' | 'card' | 'thumb') {
    TestBed.configureTestingModule({ imports: [NoPhotoPlaceholder] });
    const fixture = TestBed.createComponent(NoPhotoPlaceholder);
    fixture.componentRef.setInput('taxonomicClass', taxonomicClass);
    fixture.componentRef.setInput('size', size);
    fixture.detectChanges();
    return fixture;
  }

  it.each([
    ['mammal', 'mammal'],
    ['bird', 'bird'],
    ['reptile', 'reptile'],
    ['amphibian', 'amphibian'],
    ['fish', 'fish'],
    ['invertebrate', 'invertebrate'],
  ])('uses the %s silhouette for that animal class', (taxonomicClass, shape) => {
    const fixture = setup(taxonomicClass, 'thumb');

    expect(fixture.nativeElement.querySelector(`svg [data-shape="${shape}"]`)).not.toBeNull();
  });

  it.each(['  MAMMAL ', ' BIRD', 'fish  '])(
    'matches the class after trimming spaces and ignoring case: %s',
    (taxonomicClass) => {
      const fixture = setup(taxonomicClass, 'thumb');

      expect(fixture.nativeElement.querySelector(`svg [data-shape="${taxonomicClass.trim().toLowerCase()}"]`)).not.toBeNull();
    },
  );

  it.each([null, '', 'unknown', '  ', 'not an animal class'])('uses the generic silhouette for %s', (taxonomicClass) => {
    const fixture = setup(taxonomicClass, 'thumb');

    expect(fixture.nativeElement.querySelector('svg [data-shape="generic"]')).not.toBeNull();
  });

  it.each(['large', 'card'] as const)('shows accessible text in the %s variant', (size) => {
    const fixture = setup('bird', size);
    const placeholder = fixture.nativeElement.querySelector('.placeholder') as HTMLElement;

    expect(placeholder.textContent).toContain('No photo known yet');
    expect(placeholder.getAttribute('aria-label')).toBeNull();
    expect(placeholder.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows only an accessible silhouette in the thumb variant', () => {
    const fixture = setup('bird', 'thumb');
    const placeholder = fixture.nativeElement.querySelector('.placeholder') as HTMLElement;

    expect(placeholder.textContent?.trim()).toBe('');
    expect(placeholder.getAttribute('role')).toBe('img');
    expect(placeholder.getAttribute('aria-label')).toBe('No photo known yet');
    expect(placeholder.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});