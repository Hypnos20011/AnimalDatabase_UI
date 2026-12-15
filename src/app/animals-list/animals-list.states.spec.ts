import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { AnimalListState } from './animal-list-state';
import { AnimalsList } from './animals-list';
import { provideLockedAdmin } from './animals-list-test-support';

function animal(id: number, commonName: string): Animal {
  return {
    id,
    commonName,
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

const animals = [animal(1, 'Wolf'), animal(2, 'Otter')];

describe('AnimalsList loading, retry and empty states', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  function configure(getAll: ReturnType<typeof vi.fn>): void {
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll } },
        {
          provide: SearchService,
          useValue: { getTop: vi.fn(() => of([])), record: vi.fn(() => of(undefined)) },
        },
      ],
    });
  }

  async function settle(
    fixture: Awaited<ReturnType<typeof TestBed.createComponent<AnimalsList>>>,
  ): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('exposes an accessible loading skeleton and replaces it after data arrives', async () => {
    const request = new Subject<Animal[]>();
    configure(vi.fn(() => request));
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.list-loading')?.getAttribute('aria-busy')).toBe('true');
    expect(element.querySelectorAll('.skeleton-tile')).toHaveLength(8);
    expect(element.querySelector('.toolbar')).not.toBeNull();

    request.next(animals);
    request.complete();
    await settle(fixture);
    expect(element.querySelector('.list-loading')).toBeNull();
    expect(element.querySelectorAll('.list-tile')).toHaveLength(2);
  });

  it('retries a failed request and renders the recovered results', async () => {
    const getAll = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValueOnce(of(animals));
    configure(getAll);
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not load the animals',
    );
    element.querySelector<HTMLButtonElement>('.list-error button')!.click();
    await settle(fixture);

    expect(getAll).toHaveBeenCalledTimes(2);
    expect(element.querySelector('[role="alert"]')).toBeNull();
    expect(element.querySelectorAll('.list-tile')).toHaveLength(2);
  });

  it('offers Clear search for query-only empties and Clear all for filtered empties', async () => {
    configure(vi.fn(() => of(animals)));
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const state = TestBed.inject(AnimalListState);

    state.query.set('no-such-animal');
    await settle(fixture);
    expect(element.querySelector('.list-empty')?.textContent).toContain(
      'No animals match your filters.',
    );
    const clearSearch = Array.from(
      element.querySelectorAll<HTMLButtonElement>('.list-empty button'),
    ).find((button) => button.textContent?.trim() === 'Clear search')!;
    clearSearch.click();
    await settle(fixture);
    expect(state.query()).toBe('');
    expect(element.querySelectorAll('.list-tile')).toHaveLength(2);

    state.selectedClasses.set(new Set(['bird']));
    await settle(fixture);
    const clearAll = Array.from(
      element.querySelectorAll<HTMLButtonElement>('.list-empty button'),
    ).find((button) => button.textContent?.trim() === 'Clear all')!;
    clearAll.click();
    await settle(fixture);
    expect(state.selectedClasses()).toEqual(new Set());
    expect(element.querySelectorAll('.list-tile')).toHaveLength(2);
  });
});
