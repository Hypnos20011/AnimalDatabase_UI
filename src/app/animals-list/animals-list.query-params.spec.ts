import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  ParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { of, Subject } from 'rxjs';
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

  it('keeps the current list state when the URL already matches it', async () => {
    const { state, navigate } = await setup(
      {
        q: 'old query',
        class: 'mammal',
        habitat: 'forest',
        status: 'least concern',
        sort: 'weight-desc',
        lengthFrom: '10',
        weightTo: '2',
      },
      true,
    );

    expect(state.query()).toBe('old query');
    expect(state.selectedClasses()).toEqual(new Set(['mammal']));
    expect(state.selectedHabitats()).toEqual(new Set(['forest']));
    expect(state.selectedStatuses()).toEqual(new Set(['least concern']));
    expect(state.sortBy()).toBe('weight-desc');
    expect(state.lengthFrom()).toBe(10);
    expect(state.weightTo()).toBe(2);
    expect(state.scrollY()).toBe(450);
    expect(navigate).not.toHaveBeenCalled();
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

  it('writes class, search, sort and cleared filters back to the URL', async () => {
    const params = new Subject<ParamMap>();
    let snapshot = convertToParamMap({});
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: params.asObservable(),
            snapshot: {
              get queryParamMap() {
                return snapshot;
              },
            },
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
    const navigate = vi.spyOn(router, 'navigate').mockImplementation((_commands, extras) => {
      snapshot = convertToParamMap((extras?.queryParams ?? {}) as Record<string, string>);
      params.next(snapshot);
      return Promise.resolve(true);
    });
    const state = TestBed.inject(AnimalListState);
    const fixture = TestBed.createComponent(AnimalsList);
    params.next(snapshot);
    fixture.detectChanges();
    await fixture.whenStable();

    state.selectedClasses.set(new Set(['bird']));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { class: 'bird' },
      replaceUrl: true,
    });

    state.query.set('kiwi');
    state.sortBy.set('newest');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { q: 'kiwi', class: 'bird', sort: 'newest' },
      replaceUrl: true,
    });

    state.query.set('');
    state.sortBy.set('relevance');
    fixture.componentInstance.clearAll();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: {},
      replaceUrl: true,
    });
    expect(state.selectedClasses().size).toBe(0);
    expect(state.query()).toBe('');
  });

  it('shows the favorites empty message for a favorites-only deep link with no saved favorites', async () => {
    const { element, state } = await setup({ favorites: '1' });

    expect(state.favoritesOnly()).toBe(true);
    expect(element.querySelector('.list-empty p')?.textContent).toContain('No favorites yet.');
    expect(element.querySelector('.list-empty p')?.textContent).not.toContain('No animals found.');
  });

  it('keeps the latest search when an earlier URL write finishes late', async () => {
    const params = new Subject<ParamMap>();
    let snapshot = convertToParamMap({});
    const pending: Array<(written: boolean) => void> = [];
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: params.asObservable(),
            snapshot: {
              get queryParamMap() {
                return snapshot;
              },
            },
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
    vi.spyOn(router, 'navigate').mockImplementation(
      () =>
        new Promise((resolve) => {
          pending.push(resolve);
        }),
    );
    const state = TestBed.inject(AnimalListState);
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    params.next(snapshot);
    await fixture.whenStable();

    state.query.set('o');
    fixture.detectChanges();
    await fixture.whenStable();
    state.query.set('ok');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(pending).toHaveLength(2);

    snapshot = convertToParamMap({ q: 'o' });
    pending[0](true);
    params.next(snapshot);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(state.query()).toBe('ok');

    snapshot = convertToParamMap({ q: 'ok' });
    pending[1](true);
    params.next(snapshot);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(state.query()).toBe('ok');
  });
});
