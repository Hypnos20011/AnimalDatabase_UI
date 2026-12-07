import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';
import { LanguageService } from '../shared/i18n/language.service';

function animal(id: number, commonName: string): Animal {
  return {
    id,
    commonName,
    scientificName: null,
    family: null,
    taxonomicClass: 'mammal',
    isDomesticated: false,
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
    profile: null,
    thumbnailUrl: null,
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
  } as unknown as Animal;
}

describe('AnimalsList translation', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.inject(LanguageService).setLanguage('en');
  });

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

  it('shows the English texts by default', async () => {
    const { text, search, element } = await render();
    expect(text('.list-heading h2')).toContain('Animals');
    expect(search().getAttribute('aria-label')).toBe('Search animals');
    expect(search().placeholder).toBe('Search name, habitat or range...');
    expect(text('.filter-toggle')).toContain('Filters');
    expect(element.querySelector('.sort .visually-hidden')!.textContent!.trim()).toBe('Sort by');
  });

  it('shows the German texts when German is stored', async () => {
    localStorage.setItem('language', 'de');
    const { text, search, element } = await render();
    expect(text('.list-heading h2')).toContain('Tiere');
    expect(search().getAttribute('aria-label')).toBe('Tiere durchsuchen');
    expect(search().placeholder).toBe('Name, Lebensraum oder Verbreitung suchen...');
    expect(text('.filter-toggle')).toContain('Filter');
    expect(element.querySelector('.sort .visually-hidden')!.textContent!.trim()).toBe(
      'Sortieren nach',
    );
  });

  it('updates the texts when the language is switched', async () => {
    const { fixture, text, search } = await render();
    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    expect(text('.list-heading h2')).toContain('Tiere');
    expect(search().placeholder).toBe('Name, Lebensraum oder Verbreitung suchen...');
  });

  it('translates the filter dialog', async () => {
    localStorage.setItem('language', 'de');
    const { element, text, openFilters } = await render();
    openFilters();
    const labels = Array.from(element.querySelectorAll('.modal .chip-label')).map((label) =>
      label.textContent!.trim(),
    );
    expect(labels).toEqual([
      'Klasse:',
      'Status:',
      'Lebensraum:',
      'Typ:',
      'Länge (cm):',
      'Gewicht (kg):',
    ]);
    expect(text('#filters-title')).toBe('Filter');
    expect(element.querySelector('.modal .close')!.getAttribute('aria-label')).toBe('Schließen');
    const placeholders = Array.from(
      element.querySelectorAll<HTMLInputElement>('.filter-ranges input'),
    ).map((input) => input.placeholder);
    expect(placeholders).toEqual(['von', 'bis', 'von', 'bis']);
    const chips = Array.from(element.querySelectorAll('.modal button.pill')).map((chip) =>
      chip.textContent!.trim(),
    );
    expect(chips).toContain('Nur Wildtiere');
    expect(text('.modal-footer .pill')).toBe('Alle zurücksetzen');
  });

  it('translates the empty state', async () => {
    localStorage.setItem('language', 'de');
    const { text } = await render([]);
    expect(text('.list-empty p')).toBe('Keine Tiere passen zu deinen Filtern.');
  });

  it('translates the sort options', async () => {
    localStorage.setItem('language', 'de');
    const { element } = await render();
    const options = Array.from(element.querySelectorAll('.sort option')).map((option) =>
      option.textContent!.trim(),
    );
    expect(options).toEqual([
      'Beste Treffer',
      'Name (A bis Z)',
      'Name (Z bis A)',
      'Längste zuerst',
      'Kürzeste zuerst',
      'Schwerste zuerst',
      'Leichteste zuerst',
      'Neueste zuerst',
    ]);
  });

  it('updates the sort options when the language is switched', async () => {
    const { fixture, element } = await render();
    const first = () => element.querySelector('.sort option')!.textContent!.trim();
    expect(first()).toBe('Best match');
    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    expect(first()).toBe('Beste Treffer');
  });

  it('translates the animal count with plurals', async () => {
    localStorage.setItem('language', 'de');
    const one = await render([animal(1, 'Okapi')]);
    expect(one.text('.list-count')).toBe('1 Tier');
    one.openFilters();
    expect(one.text('.modal-footer .apply')).toBe('1 Tier anzeigen');
    TestBed.resetTestingModule();
    const two = await render([animal(1, 'Okapi'), animal(2, 'Aye-aye')]);
    expect(two.text('.list-count')).toBe('2 Tiere');
    two.openFilters();
    expect(two.text('.modal-footer .apply')).toBe('2 Tiere anzeigen');
  });

  it('updates the animal count when the language is switched', async () => {
    const { fixture, element, openFilters } = await render([
      animal(1, 'Okapi'),
      animal(2, 'Aye-aye'),
    ]);
    expect(element.querySelector('.list-count')!.textContent!.trim()).toBe('2 animals');
    openFilters();
    expect(element.querySelector('.modal-footer .apply')!.textContent!.trim()).toBe(
      'Show 2 animals',
    );
    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    expect(element.querySelector('.list-count')!.textContent!.trim()).toBe('2 Tiere');
    expect(element.querySelector('.modal-footer .apply')!.textContent!.trim()).toBe(
      '2 Tiere anzeigen',
    );
  });

  it('translates the class, status and habitat chips', async () => {
    localStorage.setItem('language', 'de');
    const okapi = { ...animal(1, 'Okapi'), iucnStatus: 'endangered' } as Animal;
    const { element, openFilters } = await render([okapi]);
    openFilters();
    const chips = Array.from(element.querySelectorAll('.modal button.pill')).map((chip) =>
      chip.textContent!.trim(),
    );
    expect(chips).toContain('Säugetier');
    expect(chips).toContain('Stark gefährdet · 1');
    expect(chips).toContain('Wald · 1');
  });

  it('translates the class and status in each tile', async () => {
    localStorage.setItem('language', 'de');
    const okapi = { ...animal(1, 'Okapi'), iucnStatus: 'endangered' } as Animal;
    const dog = { ...animal(2, 'Dog'), iucnStatus: null } as unknown as Animal;
    const { element } = await render([okapi, dog]);
    const tiles = Array.from(element.querySelectorAll('.list-tile'));
    const okapiTile = tiles.find((tile) =>
      tile.querySelector('.card-name')!.textContent!.includes('Okapi'),
    )!;
    const dogTile = tiles.find((tile) =>
      tile.querySelector('.card-name')!.textContent!.includes('Dog'),
    )!;
    expect(okapiTile.querySelector('.card-line')!.textContent!.trim()).toBe('S\u00e4ugetier');
    expect(okapiTile.querySelector('.card-badge')!.textContent!.trim()).toBe(
      'Stark gef\u00e4hrdet',
    );
    expect(okapiTile.querySelector('.card-badge')!.getAttribute('data-status')).toBe('endangered');
    expect(dogTile.querySelector('.card-badge')!.textContent!.trim()).toBe('Status unbekannt');
  });

  it('translates the match hints', async () => {
    const okapi = {
      ...animal(1, 'Okapi'),
      habitat: 'rainforest canopy',
      rangeRegion: 'Congo',
    } as Animal;
    const { fixture, element, search } = await render([okapi]);
    const hint = () => element.querySelector('.card-line')?.textContent?.trim();
    search().value = 'canopy';
    search().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(hint()).toBe('Matches habitat');
    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    expect(hint()).toBe('Treffer im Lebensraum');
    search().value = 'congo';
    search().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(hint()).toBe('Treffer in der Verbreitung');
  });

  it('shows a translated error when the animals cannot be loaded', async () => {
    localStorage.setItem('language', 'de');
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
    expect(message()).toBe(
      'Die Tiere konnten nicht geladen werden. Bitte versuche es sp\u00e4ter noch einmal.',
    );
    expect(message()).not.toContain('Http failure');
    TestBed.inject(LanguageService).setLanguage('en');
    fixture.detectChanges();
    expect(message()).toBe('Could not load the animals. Please try again later.');
  });
});
