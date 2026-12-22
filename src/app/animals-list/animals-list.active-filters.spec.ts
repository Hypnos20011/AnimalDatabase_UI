import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { AnimalListState } from './animal-list-state';
import { AnimalsList } from './animals-list';
import { provideLockedAdmin } from './animals-list-test-support';

const animal = {
  id: 21,
  commonName: 'Savanna elephant',
  scientificName: 'Loxodonta africana',
  family: 'Elephantidae',
  taxonomicClass: 'mammal',
  lengthMmMin: 15000,
  lengthMmMax: 18000,
  weightGramsMin: 3000000,
  weightGramsMax: 5000000,
  lifespanMonthsMin: null,
  lifespanMonthsMax: null,
  iucnStatus: 'endangered',
  habitat: 'savanna',
  habitatTypes: ['savanna'],
  rangeRegion: null,
  rangeAreas: ['africa'],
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

describe('AnimalsList active filter chips', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function render() {
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of([animal])) } },
        {
          provide: SearchService,
          useValue: { getTop: vi.fn(() => of([])), record: vi.fn(() => of(undefined)) },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  async function settle(fixture: Awaited<ReturnType<typeof render>>['fixture']): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('renders removable class, status, habitat and range chips but not a favorites chip', async () => {
    const { fixture, element } = await render();
    const state = TestBed.inject(AnimalListState);
    state.query.set('no matching animal');
    state.selectedClasses.set(new Set(['mammal']));
    state.selectedStatuses.set(new Set(['endangered']));
    state.selectedHabitats.set(new Set(['savanna']));
    state.selectedRangeAreas.set(new Set(['africa']));
    state.lengthFrom.set(10);
    state.lengthTo.set(20);
    state.weightFrom.set(2);
    state.weightTo.set(5);
    state.favoritesOnly.set(true);
    await settle(fixture);

    const active = element.querySelector<HTMLElement>('.active-filters')!;
    const chips = Array.from(active.querySelectorAll<HTMLButtonElement>('button:not(.clear)'));
    expect(
      element.querySelector<HTMLButtonElement>('.filter-toggle')?.getAttribute('aria-label'),
    ).toBe('Filters, 7 active');
    expect(chips.map((chip) => chip.getAttribute('aria-label'))).toEqual([
      'Remove filter Mammal',
      'Remove filter Endangered',
      'Remove filter Savanna',
      'Remove filter Africa',
      'Remove filter Length',
      'Remove filter Weight',
    ]);
    expect(chips.map((chip) => chip.textContent?.trim())).toEqual([
      'Mammal ×',
      'Endangered ×',
      'Savanna ×',
      'Africa ×',
      'Length 10–20 cm ×',
      'Weight 2–5 kg ×',
    ]);
    expect(active.textContent).not.toContain('Favorites only');

    for (const label of [
      'Remove filter Mammal',
      'Remove filter Endangered',
      'Remove filter Savanna',
      'Remove filter Africa',
      'Remove filter Length',
      'Remove filter Weight',
    ]) {
      active.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click();
      await settle(fixture);
    }

    expect(state.selectedClasses()).toEqual(new Set());
    expect(state.selectedStatuses()).toEqual(new Set());
    expect(state.selectedHabitats()).toEqual(new Set());
    expect(state.selectedRangeAreas()).toEqual(new Set());
    expect(state.lengthFrom()).toBeNull();
    expect(state.lengthTo()).toBeNull();
    expect(state.weightFrom()).toBeNull();
    expect(state.weightTo()).toBeNull();
    expect(state.favoritesOnly()).toBe(true);
    expect(active.querySelectorAll('button:not(.clear)')).toHaveLength(0);

    active.querySelector<HTMLButtonElement>('button.clear')!.click();
    await settle(fixture);
    expect(state.favoritesOnly()).toBe(false);
    expect(element.querySelector('.active-filters')).toBeNull();
    expect(state.query()).toBe('no matching animal');
  });
});
