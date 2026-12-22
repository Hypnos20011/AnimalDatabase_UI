import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { AnimalListState } from './animal-list-state';
import { AnimalsList } from './animals-list';
import { provideLockedAdmin } from './animals-list-test-support';

describe('AnimalsList query params', () => {
  beforeEach(() => localStorage.clear());

  async function setup(params: Record<string, string> = {}, seedState = false) {
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: of(convertToParamMap(params)),
            snapshot: { queryParamMap: convertToParamMap(params) },
          },
        },
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of([])) } },
        {
          provide: SearchService,
          useValue: { getTop: vi.fn(() => of([])), record: vi.fn(() => of(undefined)) },
        },
      ],
    });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const state = TestBed.inject(AnimalListState);
    if (seedState) {
      state.query.set('old query');
      state.selectedClasses.set(new Set(['mammal']));
      state.selectedStatuses.set(new Set(['least concern']));
      state.selectedHabitats.set(new Set(['forest']));
      state.lengthFrom.set(10);
      state.weightTo.set(2);
      state.sortBy.set('weight-desc');
      state.scrollY.set(450);
    }
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, state, navigate, element: fixture.nativeElement as HTMLElement };
  }

  it('clears prior filters, applies recognized values, resets scroll and keeps them in the URL', async () => {
    const { state, navigate } = await setup(
      {
        q: 'frog',
        class: 'bird,unknown',
        habitat: 'desert',
        range: 'africa,unknown',
        status: 'critically endangered,endangered',
        favorites: '1',
        sort: 'length-asc',
        lengthFrom: '10',
        weightTo: '2',
      },
      true,
    );

    expect(state.query()).toBe('frog');
    expect(state.selectedClasses()).toEqual(new Set(['bird']));
    expect(state.selectedHabitats()).toEqual(new Set(['desert']));
    expect(state.selectedRangeAreas()).toEqual(new Set(['africa']));
    expect(state.selectedStatuses()).toEqual(new Set(['critically endangered', 'endangered']));
    expect(state.favoritesOnly()).toBe(true);
    expect(state.sortBy()).toBe('length-asc');
    expect(state.lengthFrom()).toBe(10);
    expect(state.weightTo()).toBe(2);
    expect(state.scrollY()).toBe(0);
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: {
        q: 'frog',
        class: 'bird',
        habitat: 'desert',
        status: 'critically endangered,endangered',
        range: 'africa',
        favorites: '1',
        sort: 'length-asc',
        lengthFrom: '10',
        weightTo: '2',
      },
      replaceUrl: true,
    });
  });

  it('leaves list state untouched when the URL has no recognized parameters', async () => {
    const { state, navigate } = await setup({ class: 'unknown', sort: 'invalid' }, true);

    expect(state.query()).toBe('old query');
    expect(state.selectedClasses()).toEqual(new Set(['mammal']));
    expect(state.selectedStatuses()).toEqual(new Set(['least concern']));
    expect(state.selectedHabitats()).toEqual(new Set(['forest']));
    expect(state.lengthFrom()).toBe(10);
    expect(state.weightTo()).toBe(2);
    expect(state.sortBy()).toBe('weight-desc');
    expect(state.scrollY()).toBe(450);
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: {
        q: 'old query',
        class: 'mammal',
        habitat: 'forest',
        status: 'least concern',
        sort: 'weight-desc',
        lengthFrom: '10',
        weightTo: '2',
      },
      replaceUrl: true,
    });
  });

  it('shows the favorites empty message for a favorites-only deep link with no saved favorites', async () => {
    const { element, state } = await setup({ favorites: '1' });

    expect(state.favoritesOnly()).toBe(true);
    expect(element.querySelector('.list-empty p')?.textContent).toContain('No favorites yet.');
    expect(element.querySelector('.list-empty p')?.textContent).not.toContain('No animals found.');
  });
});
