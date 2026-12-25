import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { Animal } from '../../animal-model/animal.model';
import { AnimalCatalogService } from '../../shared/animal-catalog.service';
import { AnimalService } from '../../shared/animal.service';
import { ReviewAnimals } from './review-animals';

const animal = {
  id: 1,
  commonName: 'Okapi',
  scientificName: 'Okapia johnstoni',
  family: 'Giraffidae',
  taxonomicClass: 'mammal',
  habitatTypes: ['forest'],
  rangeAreas: [],
  submittedBy: 'tester',
  status: 'pending',
  thumbnailUrl: 'https://example.org/okapi.jpg',
  createdAt: '2026-01-01T00:00:00Z',
} as unknown as Animal;

describe('ReviewAnimals', () => {
  function setup(pending: () => Observable<Animal[]> = () => of([animal])) {
    const api = {
      pendingReview: vi.fn(pending),
      approve: vi.fn((_id: number): Observable<void> => of(undefined)),
      reject: vi.fn((_id: number, _note: string): Observable<void> => of(undefined)),
    };
    const invalidate = vi.fn();
    TestBed.configureTestingModule({
      imports: [ReviewAnimals],
      providers: [
        provideRouter([]),
        { provide: AnimalCatalogService, useValue: { invalidate } },
        { provide: AnimalService, useValue: api },
      ],
    });
    const fixture = TestBed.createComponent(ReviewAnimals);
    fixture.detectChanges();
    return {
      fixture,
      component: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement,
      api,
      invalidate,
    };
  }

  it('shows loading, then the list with information and links', () => {
    const result = new Subject<Animal[]>();
    const { fixture, element } = setup(() => result);
    expect(element.textContent).toContain('Loading...');
    result.next([animal]);
    fixture.detectChanges();
    expect(element.textContent).toContain('Okapia johnstoni');
    expect(element.textContent).toContain('Giraffidae');
    expect(element.textContent).toContain('mammal');
    expect(element.textContent).toContain('Forest');
    expect(element.textContent).toContain('Submitted by tester');
    expect(element.textContent).toContain('No game range yet.');
    expect(element.querySelector('.animal-header p')?.textContent?.trim()).toBe(
      'Okapia johnstoni · Giraffidae · mammal · Forest',
    );
    expect(element.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(element.querySelector('a[href="/animals/1"]')).not.toBeNull();
    expect(element.querySelector('a[href="/animals/1/edit"]')).not.toBeNull();
  });

  it('joins only present metadata and shows the submitted role', () => {
    const submittedByAdmin = {
      ...animal,
      scientificName: null,
      family: 'Giraffidae',
      taxonomicClass: null,
      habitatTypes: ['ocean', 'forest'],
      submittedBy: 'admin',
    } as unknown as Animal;
    const { element } = setup(() => of([submittedByAdmin]));

    expect(element.querySelector('.animal-header p')?.textContent?.trim()).toBe(
      'Giraffidae · Ocean, Forest',
    );
    expect(element.textContent).toContain('Submitted by admin');
  });

  it('falls back from a failed self-hosted review photo before hiding it', () => {
    const hosted = {
      ...animal,
      thumbnailUrl: 'https://example.org/okapi.jpg',
      thumbnail: {
        src: '/media/okapi.webp',
        srcset: '/media/okapi.webp 1x',
        width: 800,
        height: 600,
      },
    } as unknown as Animal;
    const { fixture, element } = setup(() => of([hosted]));
    const image = () => element.querySelector('img')!;

    expect(image().getAttribute('src')).toBe('/media/okapi.webp');
    image().dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(image().getAttribute('src')).toBe('https://example.org/okapi.jpg');
    image().dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('app-no-photo-placeholder')).not.toBeNull();
  });

  it('shows the silhouette-only placeholder for missing and failed review photos', () => {
    const missing = { ...animal, thumbnailUrl: null } as unknown as Animal;
    const failed = { ...animal, id: 2 } as unknown as Animal;
    const { fixture, element } = setup(() => of([missing, failed]));

    expect(element.querySelectorAll('app-no-photo-placeholder')).toHaveLength(1);
    expect(element.querySelector('app-no-photo-placeholder')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    element.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelectorAll('app-no-photo-placeholder')).toHaveLength(2);
  });

  it('shows an error with retry and an empty state after retry', () => {
    let attempts = 0;
    const { fixture, element } = setup(() =>
      ++attempts === 1 ? throwError(() => new Error()) : of([]),
    );
    expect(element.querySelector('[role="alert"]')).not.toBeNull();
    element.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    fixture.detectChanges();
    expect(element.textContent).toContain('No new animals are waiting for review.');
  });

  it('ignores a stale review list after a newer reload finishes', () => {
    const first = new Subject<Animal[]>();
    const second = new Subject<Animal[]>();
    let attempts = 0;
    const { fixture, component } = setup(() => (++attempts === 1 ? first : second));
    const later = { ...animal, id: 2, commonName: 'Axolotl' } as unknown as Animal;

    component.load();
    second.next([later]);
    fixture.detectChanges();
    first.next([animal]);
    fixture.detectChanges();

    expect(component.rows()).toEqual([later]);
    expect(component.loading()).toBe(false);
  });

  it('blocks another row while one review action is still in flight', () => {
    const second = { ...animal, id: 2, commonName: 'Axolotl' } as unknown as Animal;
    const { component, api } = setup(() => of([animal, second]));
    const result = new Subject<void>();
    api.approve.mockReturnValue(result);

    component.approve(1);
    component.approve(2);
    component.reject(2);

    expect(api.approve).toHaveBeenCalledTimes(1);
    expect(api.approve).toHaveBeenCalledWith(1);
    expect(api.reject).not.toHaveBeenCalled();
    result.next();
  });

  it('approves once, disables other actions, removes the row and invalidates the catalog', () => {
    const { fixture, component, element, api, invalidate } = setup();
    const result = new Subject<void>();
    api.approve.mockReturnValue(result);
    component.approve(1);
    component.approve(1);
    fixture.detectChanges();
    expect(api.approve).toHaveBeenCalledTimes(1);
    expect(element.textContent).toContain('Approving...');
    expect(
      [...element.querySelectorAll<HTMLButtonElement>('.actions button')].every(
        (button) => button.disabled,
      ),
    ).toBe(true);
    result.next();
    fixture.detectChanges();
    expect(component.rows()).toEqual([]);
    expect(invalidate).toHaveBeenCalledOnce();
  });

  it.each(['A reason', ''])('rejects with a note of %s', (note) => {
    const { fixture, component, element, api, invalidate } = setup();
    component.rejecting.set(1);
    fixture.detectChanges();
    const textarea = element.querySelector<HTMLTextAreaElement>('textarea')!;
    expect(textarea.maxLength).toBe(500);
    textarea.value = note;
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(element.textContent).toContain(`${note.length}/500`);
    component.reject(1);
    expect(api.reject).toHaveBeenCalledWith(1, note);
    expect(component.rows()).toEqual([]);
    expect(invalidate).toHaveBeenCalledOnce();
  });

  it('rejects with a 500-character note and ignores a longer note', () => {
    const { component, api } = setup();
    const allowed = 'x'.repeat(500);
    component.setNote(1, allowed);
    component.reject(1);
    expect(api.reject).toHaveBeenCalledWith(1, allowed);

    api.reject.mockClear();
    component.rows.set([animal]);
    component.setNote(1, 'x'.repeat(501));
    component.reject(1);
    expect(api.reject).not.toHaveBeenCalled();
    expect(component.rows()).toEqual([animal]);
  });

  it.each([
    [404, 'That animal no longer exists.'],
    [409, 'That animal was already reviewed.'],
  ] as const)('reloads after approve fails with %s', (status, message) => {
    const { fixture, component, element, api, invalidate } = setup();
    api.approve.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
    component.approve(1);
    fixture.detectChanges();
    expect(api.pendingReview).toHaveBeenCalledTimes(2);
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(message);
    expect(invalidate).toHaveBeenCalledOnce();
  });

  it.each([
    [404, 'That animal no longer exists.'],
    [409, 'That animal was already reviewed.'],
  ] as const)('reloads on %s and retains the typed note', (status, message) => {
    const { fixture, component, element, api, invalidate } = setup();
    component.rejecting.set(1);
    component.setNote(1, 'Keep this');
    api.reject.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
    component.reject(1);
    fixture.detectChanges();
    expect(api.pendingReview).toHaveBeenCalledTimes(2);
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(message);
    expect(element.querySelector('.reject-panel')).toBeNull();
    expect(component.notes()[1]).toBe('Keep this');
    expect(invalidate).toHaveBeenCalledOnce();
  });

  it('shows access denied and preserves the note on 403', () => {
    const { fixture, component, element, api } = setup();
    component.rejecting.set(1);
    component.setNote(1, 'Keep this');
    api.reject.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    component.reject(1);
    fixture.detectChanges();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'You do not have permission to perform this action.',
    );
    expect(element.querySelector<HTMLTextAreaElement>('textarea')?.value).toBe('Keep this');
  });

  it('shows a retryable error when approve fails with 500', () => {
    const { fixture, component, element, api, invalidate } = setup();
    api.approve.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    component.approve(1);
    fixture.detectChanges();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not save the review. Try again.',
    );
    expect(component.rows()).toEqual([animal]);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('shows access denied when approve fails with 403', () => {
    const { fixture, component, element, api, invalidate } = setup();
    api.approve.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    component.approve(1);
    fixture.detectChanges();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'You do not have permission to perform this action.',
    );
    expect(component.rows()).toEqual([animal]);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('shows the API error for a bad request', () => {
    const { fixture, component, element, api, invalidate } = setup();
    api.approve.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              title: 'Bad Request',
              detail: 'Add at least one range area under Game facts before approving.',
            },
          }),
      ),
    );
    component.approve(1);
    fixture.detectChanges();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Add at least one range area under Game facts before approving.',
    );
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('shows the API error when reject fails with 400 and keeps the note', () => {
    const { fixture, component, element, api, invalidate } = setup();
    component.rejecting.set(1);
    component.setNote(1, 'Keep this');
    api.reject.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'The review note is too long.' },
          }),
      ),
    );
    component.reject(1);
    fixture.detectChanges();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'The review note is too long.',
    );
    expect(component.rows()).toEqual([animal]);
    expect(component.notes()[1]).toBe('Keep this');
    expect(component.rejecting()).toBe(1);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('shows a retryable error when reject fails with 500 and keeps the note', () => {
    const { fixture, component, element, api, invalidate } = setup();
    component.rejecting.set(1);
    component.setNote(1, 'Keep this');
    api.reject.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    component.reject(1);
    fixture.detectChanges();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not save the review. Try again.',
    );
    expect(component.rows()).toEqual([animal]);
    expect(component.notes()[1]).toBe('Keep this');
    expect(component.rejecting()).toBe(1);
    expect(invalidate).not.toHaveBeenCalled();
  });
});
