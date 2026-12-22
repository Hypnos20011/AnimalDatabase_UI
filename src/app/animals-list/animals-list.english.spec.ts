import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';

function animal(id: number, commonName: string): Animal {
  return {
    id,
    commonName,
    scientificName: null,
    family: null,
    taxonomicClass: 'mammal',
    lengthMmMin: null,
    lengthMmMax: null,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    iucnStatus: 'Least Concern',
    habitat: null,
    habitatTypes: ['forest'],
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

describe('AnimalsList English UI', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  afterEach(() => localStorage.clear());

  async function render(data: Animal[] = [animal(1, 'Okapi')]) {
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(data)) } },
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
    const element = fixture.nativeElement as HTMLElement;
    const text = (selector: string) => element.querySelector(selector)?.textContent?.trim() ?? '';
    const search = () => element.querySelector<HTMLInputElement>('input.search')!;
    const openFilters = () => {
      element.querySelector<HTMLButtonElement>('.filter-toggle')!.click();
      fixture.detectChanges();
    };
    return { fixture, element, text, search, openFilters };
  }

  it('shows the English heading, search labels and sort label', async () => {
    const { text, search, element } = await render();
    expect(text('.list-heading h2')).toBe('Animals');
    expect(search().getAttribute('aria-label')).toBe('Search animals');
    expect(search().placeholder).toBe('Search name, family, habitat or range...');
    expect(text('.filter-toggle')).toContain('Filters');
    expect(element.querySelector('.sort .visually-hidden')!.textContent!.trim()).toBe('Sort by');
  });

  it('shows English filter labels and controls', async () => {
    const { element, text, openFilters } = await render();
    openFilters();
    const labels = Array.from(element.querySelectorAll('.modal .chip-label')).map((label) =>
      label.textContent!.trim(),
    );
    expect(labels).toEqual([
      'Class:',
      'Status:',
      'Habitat:',
      'Region:',
      'Length (cm):',
      'Weight (kg):',
    ]);
    expect(text('#filters-title')).toBe('Filters');
    expect(element.querySelector('.modal .close')!.getAttribute('aria-label')).toBe('Close');
    const placeholders = Array.from(
      element.querySelectorAll<HTMLInputElement>('.filter-ranges input'),
    ).map((input) => input.placeholder);
    expect(placeholders).toEqual(['from', 'to', 'from', 'to']);
    expect(text('.modal-footer .pill')).toBe('Clear all');
  });

  it('shows the English empty state and keeps errors out of the message', async () => {
    const { text } = await render([]);
    expect(text('.list-empty p')).toBe('No animals match your filters.');
  });

  it('shows the English sort options', async () => {
    const { element } = await render();
    const options = Array.from(element.querySelectorAll('.sort option')).map((option) =>
      option.textContent!.trim(),
    );
    expect(options).toEqual([
      'Best match',
      'Name (A to Z)',
      'Name (Z to A)',
      'Longest first',
      'Shortest first',
      'Heaviest first',
      'Lightest first',
      'Newest first',
    ]);
  });

  it('formats the animal and filter counts with English singular and plural forms', async () => {
    const one = await render([animal(1, 'Okapi')]);
    expect(one.text('.list-count')).toBe('1 animal');
    one.openFilters();
    expect(one.text('.modal-footer .apply')).toBe('Show 1 animal');
    TestBed.resetTestingModule();
    const two = await render([animal(1, 'Okapi'), animal(2, 'Aye-aye')]);
    expect(two.text('.list-count')).toBe('2 animals');
    two.openFilters();
    expect(two.text('.modal-footer .apply')).toBe('Show 2 animals');
  });

  it('shows English class, status and habitat labels in filters', async () => {
    const okapi = {
      ...animal(1, 'Okapi'),
      iucnStatus: 'endangered',
      rangeAreas: ['africa'],
    } as Animal;
    const { element, openFilters } = await render([okapi]);
    openFilters();
    const chips = Array.from(element.querySelectorAll('.modal button.pill')).map((chip) =>
      chip.textContent!.trim(),
    );
    expect(chips).toContain('Mammal');
    expect(chips).toContain('Endangered · 1');
    expect(chips).toContain('Forest · 1');
    expect(chips).toContain('Africa · 1');
    expect(chips).not.toContain('Wild only');
  });

  it('shows English class and status labels on animal tiles', async () => {
    const okapi = { ...animal(1, 'Okapi'), iucnStatus: 'endangered' } as Animal;
    const dog = { ...animal(2, 'Dog'), iucnStatus: 'unknown' } as unknown as Animal;
    const { element } = await render([okapi, dog]);
    const tiles = Array.from(element.querySelectorAll('.list-tile'));
    const okapiTile = tiles.find((tile) =>
      tile.querySelector('.card-name')!.textContent!.includes('Okapi'),
    )!;
    const dogTile = tiles.find((tile) =>
      tile.querySelector('.card-name')!.textContent!.includes('Dog'),
    )!;
    expect(okapiTile.querySelector('.card-line')!.textContent!.trim()).toBe('Mammal');
    expect(okapiTile.querySelector('.card-badge')!.textContent!.trim()).toBe('Endangered');
    expect(okapiTile.querySelector('.card-badge')!.getAttribute('data-status')).toBe('endangered');
    expect(dogTile.querySelector('.card-badge')).toBeNull();
  });

  it('shows English match hints for habitat and range results', async () => {
    const okapi = {
      ...animal(1, 'Okapi'),
      habitatTypes: ['tropical rainforest'],
      rangeRegion: 'Congo',
    } as Animal;
    const { fixture, element, search } = await render([okapi]);
    const hint = () => element.querySelector('.card-line')?.textContent?.trim();
    search().value = 'rainforest';
    search().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(hint()).toBe('Matches habitat');
    search().value = 'congo';
    search().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(hint()).toBe('Matches range');
  });

  it('shows an English error when the animals cannot be loaded', async () => {
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        {
          provide: AnimalService,
          useValue: { getAll: vi.fn(() => throwError(() => new Error('Http failure response'))) },
        },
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
    const element = fixture.nativeElement as HTMLElement;
    const message = () => element.querySelector('.list-error p')!.textContent!.trim();
    expect(message()).toBe('Could not load the animals. Please try again later.');
    expect(message()).not.toContain('Http failure');
  });
});
