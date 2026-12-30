import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AdminKeyService } from '../admin/admin-key.service';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { FavoritesService } from './favorites.service';
import { SearchService } from './search.service';
import { AnimalListState } from './animal-list-state';
import { AnimalsList } from './animals-list';

function animal(id: number): Animal {
  return {
    id,
    commonName: `Animal ${String(id).padStart(3, '0')}`,
    scientificName: null,
    family: null,
    taxonomicClass: 'mammal',
    lengthMmMin: null,
    lengthMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    iucnStatus: null,
    habitat: null,
    habitatTypes: [],
    rangeRegion: null,
    dangerLevel: null,
    activityPattern: null,
    skittishness: null,
    handlingOk: null,
    rangeKind: null,
    profile: null,
    thumbnailUrl: null,
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
  } as unknown as Animal;
}

const animals = Array.from({ length: 75 }, (_, index) => animal(index + 1));

describe('AnimalsList progressive results', () => {
  const originalScrollTo = window.scrollTo;
  let scrollTo: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
  });

  afterEach(() => {
    localStorage.clear();
    window.scrollTo = originalScrollTo;
  });

  function configure() {
    const key = signal<string | null>(null);
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        {
          provide: AdminKeyService,
          useValue: { key: key.asReadonly(), unlocked: () => !!key() },
        },
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(animals)) } },
        {
          provide: SearchService,
          useValue: { getTop: vi.fn(() => of([])), record: vi.fn(() => of(undefined)) },
        },
      ],
    });
    return key;
  }

  async function render() {
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  async function settle(fixture: ComponentFixture<AnimalsList>): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('adds results in batches, focuses the first new card and hides pagination when complete', async () => {
    configure();
    const { fixture, element } = await render();
    const showing = () => element.querySelector('.list-pagination p')?.textContent?.trim();
    const showMore = () => element.querySelector<HTMLButtonElement>('.list-pagination button')!;

    expect(element.querySelectorAll('.list-tile')).toHaveLength(36);
    expect(showing()).toBe('Showing 36 of 75');

    showMore().click();
    await settle(fixture);
    expect(element.querySelectorAll('.list-tile')).toHaveLength(72);
    expect(showing()).toBe('Showing 72 of 75');
    expect(document.activeElement).toBe(
      element.querySelectorAll<HTMLAnchorElement>('.list-tile app-animal-card a.animal-card')[36],
    );

    showMore().click();
    await settle(fixture);
    expect(element.querySelectorAll('.list-tile')).toHaveLength(75);
    expect(element.querySelector('.list-pagination')).toBeNull();
  });

  it('resets the visible page when search, any filter, sorting or key changes', async () => {
    const key = configure();
    const { fixture } = await render();
    const state = TestBed.inject(AnimalListState);
    const changes = [
      () => state.query.set('Animal'),
      () => state.selectedClasses.set(new Set(['mammal'])),
      () => state.selectedStatuses.set(new Set(['endangered'])),
      () => state.selectedHabitats.set(new Set(['forest'])),
      () => state.selectedRangeAreas.set(new Set(['africa'])),
      () => state.lengthFrom.set(10),
      () => state.lengthTo.set(20),
      () => state.weightFrom.set(1),
      () => state.weightTo.set(10),
      () => state.favoritesOnly.set(true),
      () => state.sortBy.set('name-desc'),
      () => key.set('tester'),
    ];

    for (const change of changes) {
      state.visibleCount.set(72);
      change();
      await settle(fixture);
      expect(state.visibleCount()).toBe(36);
    }
  });

  it('resets the visible page when favorites change while Favorites only is active', async () => {
    configure();
    const { fixture } = await render();
    const state = TestBed.inject(AnimalListState);
    state.favoritesOnly.set(true);
    await settle(fixture);
    state.visibleCount.set(72);

    TestBed.inject(FavoritesService).toggle(1, animals[0].commonName);
    await settle(fixture);

    expect(state.visibleCount()).toBe(36);
  });

  it('preserves list state when the list is recreated', async () => {
    configure();
    const first = await render();
    const state = TestBed.inject(AnimalListState);
    state.query.set('Animal');
    state.selectedClasses.set(new Set(['mammal']));
    state.sortBy.set('name-desc');
    await settle(first.fixture);
    state.visibleCount.set(72);
    state.scrollY.set(450);
    await settle(first.fixture);
    first.fixture.destroy();
    scrollTo.mockClear();

    const second = await render();

    expect(state.query()).toBe('Animal');
    expect(state.selectedClasses()).toEqual(new Set(['mammal']));
    expect(state.sortBy()).toBe('name-desc');
    expect(state.visibleCount()).toBe(72);
    expect(second.element.querySelectorAll('.list-grid .list-tile')).toHaveLength(72);
    expect(second.element.querySelector('.list-compact')).toBeNull();
    expect(second.element.querySelector('.list-pagination p')?.textContent?.trim()).toBe(
      'Showing 72 of 75',
    );
    expect(scrollTo).toHaveBeenCalledOnce();
    expect(scrollTo).toHaveBeenCalledWith(0, 450);
  }, 15_000);
});
