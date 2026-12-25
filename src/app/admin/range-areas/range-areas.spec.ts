import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { RangeAreas } from './range-areas';
import { RangeAreaReviewService, type RangeAreaReview } from './range-area-review.service';

const review: RangeAreaReview = {
  legacyOceania: [
    {
      id: 185,
      commonName: 'Great spotted kiwi',
      scientificName: 'Apteryx haastii',
      status: 'approved',
      rangeAreas: ['oceania'],
      rangeRegion: 'New Zealand',
      rangeKind: 'endemicTo',
      endemicTo: 'New Zealand',
    },
  ],
  asiaReview: [
    {
      id: 202,
      commonName: 'Bornean orangutan',
      scientificName: 'Pongo pygmaeus',
      status: 'pending',
      rangeAreas: ['asia'],
      rangeRegion: 'Borneo',
      rangeKind: 'endemicTo',
      endemicTo: 'Borneo',
      mentionsSoutheastAsia: true,
    },
  ],
};

describe('RangeAreas', () => {
  beforeEach(() => TestBed.resetTestingModule());

  function setup(load: () => Observable<RangeAreaReview> = () => of(review)) {
    const service = { getReview: vi.fn(load) };
    TestBed.configureTestingModule({
      imports: [RangeAreas],
      providers: [provideRouter([]), { provide: RangeAreaReviewService, useValue: service }],
    });
    const fixture = TestBed.createComponent(RangeAreas);
    fixture.detectChanges();
    return {
      fixture,
      component: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement,
      service,
    };
  }

  it('shows both counted sections, the Southeast Asia hint, and edit links', () => {
    const { element, service } = setup();

    expect(service.getReview).toHaveBeenCalledOnce();
    expect(element.querySelector('#legacy-oceania-title')?.textContent).toContain(
      'Oceania (legacy)',
    );
    expect(element.querySelector('#asia-review-title')?.textContent).toContain('Asia review');
    expect(
      element.querySelector('.section-count[aria-label="Legacy Oceania animal count"]')
        ?.textContent,
    ).toBe('1');
    expect(
      element.querySelector('.section-count[aria-label="Asia animal count"]')?.textContent,
    ).toBe('1');
    expect(element.textContent).toContain(
      'Re-tag these animals with Australia, New Zealand, New Guinea or Pacific Islands.',
    );
    expect(element.textContent).toContain('Asia now means the rest of Asia.');
    expect(element.querySelector('.southeast-asia-hint')?.textContent).toContain(
      'Mentions Southeast Asia',
    );
    expect(element.querySelector('[data-animal-id="185"] a')?.getAttribute('href')).toBe(
      '/animals/185/edit',
    );
    expect(element.querySelector('[data-animal-id="202"] a')?.getAttribute('href')).toBe(
      '/animals/202/edit',
    );
    expect(element.querySelector('[data-animal-id="185"]')?.textContent).toContain('ID 185');
    expect(element.querySelector('[data-animal-id="185"]')?.textContent).toContain('New Zealand');
    expect(element.querySelector('[data-animal-id="202"]')?.textContent).toContain('pending');
  });

  it('shows the empty state for both lists', () => {
    const { element } = setup(() => of({ legacyOceania: [], asiaReview: [] }));

    expect(element.textContent).toContain('All animals are re-tagged.');
    expect(element.textContent).toContain('No Asia animals to review.');
  });

  it('shows a loading state while the endpoint is pending', () => {
    const response = new Subject<RangeAreaReview>();
    const { fixture, element, service } = setup(() => response);

    expect(service.getReview).toHaveBeenCalledOnce();
    expect(element.textContent).toContain('Loading range area review...');
    response.next(review);
    fixture.detectChanges();
    expect(element.textContent).not.toContain('Loading range area review...');
  });

  it('explains when the API endpoint has not been deployed', () => {
    const { element } = setup(() =>
      throwError(() => new HttpErrorResponse({ status: 404, statusText: 'Not Found' })),
    );

    expect(element.textContent).toContain(
      'The range areas review endpoint is not available yet. Deploy the API update to use this page.',
    );
  });

  it.each([
    [401, 'Your admin session has expired. Unlock again to load range areas.'],
    [403, 'Admin access is required to load range areas.'],
    [500, 'Could not load range areas. Try again.'],
  ] as const)('shows a clear %i load error', (status, expected) => {
    const { element } = setup(() =>
      throwError(() => new HttpErrorResponse({ status, statusText: 'Request failed' })),
    );

    expect(element.textContent).toContain(expected);
  });

  it('falls back to the stored id when a range area has no display name', () => {
    const { component } = setup();

    expect(component.rangeAreaName('southeast asia')).toBe('Southeast Asia');
    expect(component.rangeAreaName('old-range-area')).toBe('old-range-area');
  });

  it('reloads the range-area review after Retry', () => {
    let attempts = 0;
    const { fixture, element, service } = setup(() =>
      ++attempts === 1
        ? throwError(() => new HttpErrorResponse({ status: 500, statusText: 'Server Error' }))
        : of(review),
    );

    expect(element.textContent).toContain('Could not load range areas. Try again.');
    element.querySelector<HTMLButtonElement>('.load-error button')!.click();
    fixture.detectChanges();

    expect(service.getReview).toHaveBeenCalledTimes(2);
    expect(element.querySelector('[data-animal-id="185"]')).not.toBeNull();
    expect(element.querySelector('[data-animal-id="202"]')).not.toBeNull();
  });
});

