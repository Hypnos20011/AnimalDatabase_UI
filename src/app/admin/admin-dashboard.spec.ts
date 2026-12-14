import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { AdminKeyService } from './admin-key.service';
import { AdminDashboard } from './admin-dashboard';

describe('AdminDashboard', () => {
  function setup(pendingReview: () => Observable<Animal[]>) {
    const lock = vi.fn();
    TestBed.configureTestingModule({
      imports: [AdminDashboard],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: { pendingReview } },
        { provide: AdminKeyService, useValue: { lock } },
      ],
    });
    const fixture = TestBed.createComponent(AdminDashboard);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement, lock };
  }

  it('shows the Review and Habitat review cards and loads the Review count once', () => {
    const request = new Subject<Animal[]>();
    const pendingReview = vi.fn(() => request);
    const { fixture, element, lock } = setup(pendingReview);

    expect(pendingReview).toHaveBeenCalledOnce();
    expect(element.querySelectorAll('.card')).toHaveLength(2);
    expect(element.querySelector('.card-review')).not.toBeNull();
    expect(element.querySelector('.card-review .card-count')?.textContent?.trim()).toBe('—');
    expect(element.querySelector('.card-review')?.getAttribute('aria-label')).toBe(
      'Review count is loading',
    );
    expect(element.querySelector('.card-review')?.getAttribute('href')).toBe('/admin/review');
    expect(element.querySelector('.card-habitat-review')?.getAttribute('href')).toBe(
      '/admin/habitat-review',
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
});
