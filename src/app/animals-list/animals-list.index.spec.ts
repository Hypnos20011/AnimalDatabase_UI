import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalListState } from './animal-list-state';
import { AnimalService } from '../shared/animal.service';
import { LanguageService } from '../shared/i18n/language.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';

function animal(id: number, commonName: string, extra: Partial<Animal> = {}): Animal {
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
    iucnStatus: null,
    habitat: null,
    habitatTypes: [],
    rangeRegion: null,
    profile: null,
    thumbnailUrl: null,
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
    ...extra,
  } as unknown as Animal;
}

const animals = [
  animal(1, 'Aardvark', { iucnStatus: 'Least Concern', family: 'Orycteropodidae' }),
  animal(2, 'Okapi', {
    iucnStatus: 'Endangered',
    family: 'Giraffidae',
    habitat: 'Dense tropical rainforest',
    habitatTypes: ['forest'],
  }),
  animal(3, 'Tiger'),
];

describe('AnimalsList index', () => {
  let record: ReturnType<typeof vi.fn>;

  beforeEach(() => localStorage.clear());

  async function render() {
    record = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([{ path: 'animals/:id', children: [] }]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(animals)) } },
        { provide: SearchService, useValue: { getTop: vi.fn(() => of([])), record } },
      ],
    });
    TestBed.inject(LanguageService).setLanguage('en');
    TestBed.inject(AnimalListState).listView.set('cards');
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const tiles = () => Array.from(element.querySelectorAll<HTMLElement>('.list-tile'));
    return { fixture, element, tiles };
  }

  it('renders animal cards that link to the detail page', async () => {
    const { tiles } = await render();
    const links = tiles().map((tile) => tile.querySelector<HTMLAnchorElement>('a.animal-card')!);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/animals/1',
      '/animals/2',
      '/animals/3',
    ]);
    expect(tiles().map((tile) => tile.querySelector('.card-name')!.textContent!.trim())).toEqual([
      'Aardvark',
      'Okapi',
      'Tiger',
    ]);
  });

  it('shows translated status labels and an unknown fallback on the cards', async () => {
    const { tiles } = await render();
    const badges = tiles().map((tile) => tile.querySelector('.card-badge')!.textContent!.trim());
    expect(badges).toEqual(['Least concern', 'Endangered', 'Status unknown']);
  });

  it('switches between card and compact list views', async () => {
    const { fixture, element } = await render();
    const buttons = element.querySelectorAll<HTMLButtonElement>('.list-view-toggle button');
    const cards = buttons[0];
    const compact = buttons[1];
    expect(cards.classList.contains('pill')).toBe(true);
    expect(cards.getAttribute('aria-pressed')).toBe('true');
    expect(compact.getAttribute('aria-pressed')).toBe('false');
    expect(cards.tabIndex).toBe(0);
    expect(compact.tabIndex).toBe(0);
    compact.click();
    fixture.detectChanges();
    expect(compact.getAttribute('aria-pressed')).toBe('true');
    expect(cards.getAttribute('aria-pressed')).toBe('false');
    expect(element.querySelectorAll('.list-compact .list-entry')).toHaveLength(3);
    expect(element.querySelector('.list-grid .list-tile')).toBeNull();
    cards.click();
    fixture.detectChanges();
    expect(cards.getAttribute('aria-pressed')).toBe('true');
    expect(element.querySelectorAll('.list-grid .list-tile')).toHaveLength(3);
  });

  it('records the search when a row is opened', async () => {
    const { tiles, fixture } = await render();
    tiles()[1].querySelector<HTMLAnchorElement>('a.animal-card')!.click();
    await fixture.whenStable();
    expect(record).toHaveBeenCalledWith('', 2);
  });

  it('shows the count in the header', async () => {
    const { element } = await render();
    expect(element.querySelector('.list-count')!.textContent!.trim()).toBe('3 animals');
  });

  it('shares the visible animals as the random pool', async () => {
    await render();
    expect(TestBed.inject(AnimalListState).randomPool()).toEqual([1, 2, 3]);
  });
});
