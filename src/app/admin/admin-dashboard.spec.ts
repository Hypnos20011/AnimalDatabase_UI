import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { AdminKeyService } from './admin-key.service';
import {
  RangeAreaReviewService,
  type RangeAreaReview,
} from './range-areas/range-area-review.service';
import { AdminDashboard } from './admin-dashboard';

describe('AdminDashboard', () => {
  function setup(
    pendingReview: () => Observable<Animal[]>,
    rangeAreaReview: () => Observable<RangeAreaReview> = () =>
      of({ legacyOceania: [], asiaReview: [] }),
    role: 'admin' | 'tester' = 'admin',
  ) {
    const lock = vi.fn();
    const getRangeAreaReview = vi.fn(rangeAreaReview);
    TestBed.configureTestingModule({
      imports: [AdminDashboard],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: { pendingReview } },
        { provide: AdminKeyService, useValue: { lock, role: signal(role) } },
        { provide: RangeAreaReviewService, useValue: { getReview: getRangeAreaReview } },
      ],
    });
    const fixture = TestBed.createComponent(AdminDashboard);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement, lock, getRangeAreaReview };
  }

  it('shows the Review and Habitat review cards and loads the Review count once', () => {
    const request = new Subject<Animal[]>();
    const pendingReview = vi.fn(() => request);
    const rangeAreaRequest = vi.fn(() =>
      of({ legacyOceania: [{ id: 1 }], asiaReview: [{ id: 2 }, { id: 3 }] } as RangeAreaReview),
    );
    const { fixture, element, lock, getRangeAreaReview } = setup(pendingReview, rangeAreaRequest);

    expect(pendingReview).toHaveBeenCalledOnce();
    expect(getRangeAreaReview).toHaveBeenCalledOnce();
    expect(element.querySelectorAll('.card')).toHaveLength(3);
    expect(element.querySelector('.card-review')).not.toBeNull();
    expect(element.querySelector('.card-review .card-count')?.textContent?.trim()).toBe('—');
    expect(element.querySelector('.card-review')?.getAttribute('aria-label')).toBe(
      'Review count is loading',
    );
    expect(element.querySelector('.card-review')?.getAttribute('href')).toBe('/admin/review');
    expect(element.querySelector('.card-habitat-review')?.getAttribute('href')).toBe(
      '/admin/habitat-review',
    );
    expect(element.querySelector('.card-range-areas')?.getAttribute('href')).toBe(
      '/admin/range-areas',
    );
    expect(element.querySelector('.card-range-areas')?.textContent).toContain('1 Oceania · 2 Asia');
    expect(element.querySelector('.card-range-areas')?.textContent).toContain(
      'Review Oceania and Asia range areas',
    );
    expect(element.querySelector('.status')).toBeNull();

    request.next([{ id: 1 }, { id: 2 }] as Animal[]);
    fixture.detectChanges();
    expect(element.querySelector('.card-review .card-count')?.textContent?.trim()).toBe('2');
    expect(element.querySelector('.card-review')?.getAttribute('aria-label')).toBe(
      '2 animals waiting for review',
    );
    expect(
      element.querySelector('.card-review .card-count')?.classList.contains('is-positive'),
    ).toBe(true);

    element.querySelector<HTMLButtonElement>('.lock')!.click();
    expect(lock).toHaveBeenCalledOnce();
  });

  it('shows an em dash without an error banner when the review count fails', () => {
    const { element } = setup(() => throwError(() => new Error('unavailable')));

    expect(element.querySelector('.card-review .card-count')?.textContent?.trim()).toBe('—');
    expect(element.querySelector('.card-review')?.getAttribute('aria-label')).toBe(
      'Review count is unavailable',
    );
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });

  it('shows an em dash while the review count is loading', () => {
    const request = new Subject<Animal[]>();
    const { element } = setup(() => request);

    expect(element.querySelector('.card-review .card-count')?.textContent?.trim()).toBe('—');
    expect(element.querySelector('.card-review')?.getAttribute('aria-label')).toBe(
      'Review count is loading',
    );
  });

  it('shows an em dash when the range-area counts fail to load', () => {
    const { element, getRangeAreaReview } = setup(
      () => of([]),
      () => throwError(() => new Error('unavailable')),
    );

    expect(getRangeAreaReview).toHaveBeenCalledOnce();
    expect(element.querySelector('.card-range-areas')?.textContent).toContain('—');
    expect(element.querySelector('.card-range-areas')?.getAttribute('aria-label')).toBe(
      'Range area counts are unavailable',
    );
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });

  it('does not request or show range review to testers', () => {
    const getRangeAreaReview = vi.fn(() => of({ legacyOceania: [], asiaReview: [] }));
    const { element } = setup(() => of([]), getRangeAreaReview, 'tester');

    expect(getRangeAreaReview).not.toHaveBeenCalled();
    expect(element.querySelector('.card-range-areas')).toBeNull();
  });
});
