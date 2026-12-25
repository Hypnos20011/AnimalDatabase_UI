import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { HabitatReview } from './habitat-review';
import { HabitatTypeReviewItem, HabitatTypeReviewService } from './habitat-type-review.service';

const firstAnimal: HabitatTypeReviewItem = {
  id: 8,
  commonName: 'Blue-ringed octopus',
  scientificName: 'Hapalochlaena lunulata',
  habitat: 'Tide pools and coral reefs',
  currentHabitatTypes: ['ocean'],
  suggestedNewTypes: ['coast', 'coral reef'],
};

const secondAnimal: HabitatTypeReviewItem = {
  id: 9,
  commonName: 'City fox',
  scientificName: 'Vulpes vulpes',
  habitat: 'Urban parks and gardens',
  currentHabitatTypes: ['forest'],
  suggestedNewTypes: ['urban'],
};

describe('HabitatReview', () => {
  beforeEach(() => TestBed.resetTestingModule());

  function setup(
    options: {
      load?: () => ReturnType<HabitatTypeReviewService['getReviewItems']>;
      add?: () => ReturnType<HabitatTypeReviewService['addSelectedTypes']>;
    } = {},
  ) {
    const service = {
      getReviewItems: vi.fn(options.load ?? (() => of([firstAnimal, secondAnimal]))),
      addSelectedTypes: vi.fn(options.add ?? (() => of({ id: firstAnimal.id, habitatTypes: [] }))),
    };
    TestBed.configureTestingModule({
      imports: [HabitatReview],
      providers: [provideRouter([]), { provide: HabitatTypeReviewService, useValue: service }],
    });
    const fixture = TestBed.createComponent(HabitatReview);
    fixture.detectChanges();
    return {
      fixture,
      component: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement,
      service,
    };
  }

  it('loads source habitat text, current chips, all-selected suggestions, and the remaining count', () => {
    const { element, service } = setup();

    expect(service.getReviewItems).toHaveBeenCalledOnce();
    expect(element.querySelectorAll('.review-card')).toHaveLength(2);
    expect(element.textContent).toContain('Tide pools and coral reefs');
    expect(element.textContent).toContain('Current chips');
    expect(element.textContent).toContain('Ocean');
    expect(element.textContent).toContain('Coast');
    expect(element.textContent).toContain('Coral reef');
    expect(element.querySelectorAll('.suggestion-chip[aria-pressed="true"]')).toHaveLength(3);
    expect(element.textContent).toContain('2 animals left to review');
  });

  it('toggles suggestions without applying them before Add selected', () => {
    const { fixture, element, service } = setup();
    const coast = Array.from(element.querySelectorAll<HTMLButtonElement>('.suggestion-chip')).find(
      (button) => button.textContent?.trim() === 'Coast',
    )!;

    coast.click();
    fixture.detectChanges();

    expect(coast.getAttribute('aria-pressed')).toBe('false');
    expect(service.addSelectedTypes).not.toHaveBeenCalled();
  });

  it('does not submit when every suggested habitat type is deselected', () => {
    const { fixture, component, element, service } = setup();
    component.toggleType(firstAnimal.id, 'coast');
    component.toggleType(firstAnimal.id, 'coral reef');
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('[data-animal-id="8"] .btn-primary')!.click();
    fixture.detectChanges();

    expect(service.addSelectedTypes).not.toHaveBeenCalled();
    expect(element.querySelector('[data-animal-id="8"]')).not.toBeNull();
  });

  it('adds only selected chips and removes the animal after success', () => {
    const { fixture, component, element, service } = setup();
    component.toggleType(firstAnimal.id, 'coral reef');
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.review-card .btn-primary')!.click();
    fixture.detectChanges();

    expect(service.addSelectedTypes).toHaveBeenCalledWith(firstAnimal.id, ['coast']);
    expect(element.querySelector('[data-animal-id="8"]')).toBeNull();
    expect(element.querySelectorAll('.review-card')).toHaveLength(1);
    expect(element.textContent).toContain('1 animal left to review');
  });

  it('skips an animal locally without submitting or removing it from the fetched set', () => {
    const { fixture, component, element, service } = setup();
    element.querySelector<HTMLButtonElement>('[data-animal-id="8"] .btn-secondary')!.click();
    fixture.detectChanges();

    expect(component.rows()).toHaveLength(2);
    expect(element.querySelector('[data-animal-id="8"]')).toBeNull();
    expect(element.querySelectorAll('.review-card')).toHaveLength(1);
    expect(element.textContent).toContain('1 animal left to review');
    expect(service.addSelectedTypes).not.toHaveBeenCalled();
  });

  it.each([
    [400, 'Choose at least one habitat type to add.', 'Choose at least one habitat type to add.'],
    [404, null, 'That animal no longer exists.'],
    [
      409,
      { message: 'Adding these would exceed five.', habitatTypes: ['urban'] },
      'Adding these would exceed five.',
    ],
  ] as const)(
    'shows a clear %i response and keeps the item for review',
    (status, error, expected) => {
      const { fixture, element, service } = setup({
        add: () =>
          throwError(
            () =>
              new HttpErrorResponse({
                status,
                statusText: 'Request failed',
                error,
              }),
          ),
      });
      element.querySelector<HTMLButtonElement>('[data-animal-id="8"] .btn-primary')!.click();
      fixture.detectChanges();

      expect(service.addSelectedTypes).toHaveBeenCalledOnce();
      expect(element.textContent).toContain(expected);
      expect(element.querySelector('[data-animal-id="8"]')).not.toBeNull();
      if (status === 409) {
        expect(element.querySelector('[data-animal-id="8"] .current-types')?.textContent).toContain(
          'Urban',
        );
      }
    },
  );

  it('keeps the saved habitat chips when a 409 response has a malformed type list', () => {
    const { fixture, element } = setup({
      add: () =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              statusText: 'Conflict',
              error: { message: 'The saved list changed.', habitatTypes: ['urban', 3] },
            }),
        ),
    });
    element.querySelector<HTMLButtonElement>('[data-animal-id="8"] .btn-primary')!.click();
    fixture.detectChanges();

    expect(element.textContent).toContain('The saved list changed.');
    expect(element.querySelector('[data-animal-id="8"] .current-types')?.textContent).toContain(
      'Ocean',
    );
    expect(element.querySelector('[data-animal-id="8"] .current-types')?.textContent).not.toContain(
      'Urban',
    );
  });

  it('shows an explicit auth error when the review list requires admin access', () => {
    const { fixture, element } = setup({
      load: () =>
        throwError(
          () => new HttpErrorResponse({ status: 403, statusText: 'Forbidden', error: 'Forbidden' }),
        ),
    });
    fixture.detectChanges();

    expect(element.textContent).toContain('Admin access is required to load habitat suggestions.');
  });

  it('asks the admin to unlock again when the review list session has expired', () => {
    const { element } = setup({
      load: () =>
        throwError(
          () =>
            new HttpErrorResponse({ status: 401, statusText: 'Unauthorized', error: 'Unauthorized' }),
        ),
    });

    expect(element.textContent).toContain(
      'Your admin session has expired. Unlock again to load habitat suggestions.',
    );
  });

  it('shows a generic load error when habitat suggestions cannot be fetched', () => {
    const { element } = setup({
      load: () => throwError(() => new HttpErrorResponse({ status: 500, statusText: 'Server Error' })),
    });

    expect(element.textContent).toContain('Could not load habitat review items. Try again.');
  });

  it('reloads habitat suggestions after Retry', () => {
    let attempts = 0;
    const { fixture, element, service } = setup({
      load: () =>
        ++attempts === 1
          ? throwError(() => new HttpErrorResponse({ status: 500, statusText: 'Server Error' }))
          : of([firstAnimal, secondAnimal]),
    });

    expect(element.textContent).toContain('Could not load habitat review items. Try again.');
    element.querySelector<HTMLButtonElement>('.load-error button')!.click();
    fixture.detectChanges();

    expect(service.getReviewItems).toHaveBeenCalledTimes(2);
    expect(element.querySelectorAll('.review-card')).toHaveLength(2);
    expect(element.textContent).toContain('2 animals left to review');
  });

  it.each([
    [403, 'You do not have permission to perform this action.'],
    [500, 'Could not add habitat types. Try again.'],
  ] as const)('shows a clear %i add error and keeps the item for review', (status, expected) => {
    const { fixture, element, service } = setup({
      add: () =>
        throwError(
          () => new HttpErrorResponse({ status, statusText: 'Request failed', error: null }),
        ),
    });
    element.querySelector<HTMLButtonElement>('[data-animal-id="8"] .btn-primary')!.click();
    fixture.detectChanges();

    expect(service.addSelectedTypes).toHaveBeenCalledOnce();
    expect(element.textContent).toContain(expected);
    expect(element.querySelector('[data-animal-id="8"]')).not.toBeNull();
  });

  it('asks the admin to unlock again when adding habitat types returns 401', () => {
    const { fixture, element } = setup({
      add: () =>
        throwError(
          () =>
            new HttpErrorResponse({ status: 401, statusText: 'Unauthorized', error: 'Unauthorized' }),
        ),
    });
    element.querySelector<HTMLButtonElement>('[data-animal-id="8"] .btn-primary')!.click();
    fixture.detectChanges();

    expect(element.textContent).toContain('Your admin session has expired. Unlock again to continue.');
    expect(element.querySelector('[data-animal-id="8"]')).not.toBeNull();
  });

  it('ignores a second add while the first habitat write is still in flight', () => {
    const pending = new Subject<{ id: number; habitatTypes: string[] }>();
    const { fixture, component, element, service } = setup({ add: () => pending });

    element.querySelector<HTMLButtonElement>('[data-animal-id="8"] .btn-primary')!.click();
    fixture.detectChanges();
    component.addSelected(secondAnimal);
    element.querySelector<HTMLButtonElement>('[data-animal-id="9"] .btn-primary')!.click();
    fixture.detectChanges();

    expect(service.addSelectedTypes).toHaveBeenCalledOnce();
    expect(service.addSelectedTypes).toHaveBeenCalledWith(firstAnimal.id, ['coast', 'coral reef']);
    expect(element.querySelector('[data-animal-id="8"] .btn-primary')?.textContent).toContain(
      'Adding...',
    );
    expect(
      element.querySelector<HTMLButtonElement>('[data-animal-id="9"] .btn-primary')?.disabled,
    ).toBe(true);

    pending.next({ id: firstAnimal.id, habitatTypes: ['ocean', 'coast', 'coral reef'] });
    pending.complete();
    fixture.detectChanges();

    expect(element.querySelector('[data-animal-id="8"]')).toBeNull();
    expect(element.querySelector('[data-animal-id="9"]')).not.toBeNull();
  });
});

