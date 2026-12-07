import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';
import { COMPARE_STORAGE, CompareService } from '../compare/compare.service';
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
    iucnStatus: null,
    habitat: null,
    habitatTypes: [],
    rangeRegion: null,
    profile: null,
    thumbnailUrl: null,
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
  } as unknown as Animal;
}

const animals = [animal(1, 'Okapi'), animal(2, 'Axolotl'), animal(3, 'Tapir')];

describe('AnimalsList compare', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function setup(seed?: { id: number; commonName: string }[]) {
    if (seed) localStorage.setItem(COMPARE_STORAGE, JSON.stringify(seed));
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(animals)) } },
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
    const toggle = (name: string) =>
      Array.from(element.querySelectorAll<HTMLLIElement>('.list-tile'))
        .find((tile) => tile.querySelector('.card-name')!.textContent!.trim() === name)!
        .querySelector<HTMLButtonElement>('button.compare-toggle')!;
    const tray = () => element.querySelector<HTMLElement>('section.compare-tray');
    const links = () =>
      Array.from(element.querySelectorAll<HTMLAnchorElement>('a.compare-tray-item')).map(
        (link) => ({
          text: link.textContent!.trim(),
          href: link.getAttribute('href'),
        }),
      );
    const click = (button: HTMLElement) => {
      button.click();
      fixture.detectChanges();
    };
    return {
      fixture,
      element,
      toggle,
      tray,
      links,
      click,
      compare: TestBed.inject(CompareService),
    };
  }

  it('renders an accessible compare toggle on every tile', async () => {
    const { toggle, tray } = await setup();

    expect(toggle('Okapi').getAttribute('type')).toBe('button');
    expect(toggle('Okapi').getAttribute('aria-pressed')).toBe('false');
    expect(toggle('Okapi').getAttribute('aria-label')).toBe('Add Okapi to compare');
    expect(toggle('Okapi').closest('a')).toBeNull();
    expect(tray()).toBeNull();
  });

  it('adds and removes animals from the comparison', async () => {
    const { toggle, click, compare, links, tray } = await setup();

    click(toggle('Okapi'));

    expect(compare.ids()).toEqual([1]);
    expect(toggle('Okapi').getAttribute('aria-pressed')).toBe('true');
    expect(toggle('Okapi').getAttribute('aria-label')).toBe('Remove Okapi from compare');
    expect(links()).toEqual([{ text: 'Okapi', href: '/animals/1' }]);
    expect(tray()!.querySelector('a.btn-primary')).toBeNull();

    click(toggle('Okapi'));

    expect(compare.ids()).toEqual([]);
    expect(tray()).toBeNull();
  });

  it('offers Compare now once two are picked and replaces the oldest after that', async () => {
    const { toggle, click, compare, tray } = await setup();

    click(toggle('Okapi'));
    click(toggle('Axolotl'));

    const now = tray()!.querySelector('a.btn-primary')!;
    expect(now.textContent!.trim()).toBe('Compare now');
    expect(now.getAttribute('href')).toBe('/compare');

    click(toggle('Tapir'));

    expect(compare.ids()).toEqual([2, 3]);
    expect(toggle('Okapi').getAttribute('aria-pressed')).toBe('false');
  });

  it('clears the selection from the strip', async () => {
    const { tray, click, compare } = await setup([
      { id: 1, commonName: 'Okapi' },
      { id: 2, commonName: 'Axolotl' },
    ]);

    click(tray()!.querySelector<HTMLButtonElement>('.compare-tray-actions button')!);

    expect(compare.selection()).toEqual([]);
    expect(tray()).toBeNull();
  });

  it('removes an animal directly from the compare tray', async () => {
    const { tray, click, compare, links } = await setup([
      { id: 1, commonName: 'Okapi' },
      { id: 2, commonName: 'Axolotl' },
    ]);

    click(tray()!.querySelector<HTMLButtonElement>('.compare-tray-remove')!);

    expect(compare.ids()).toEqual([2]);
    expect(links()).toEqual([{ text: 'Axolotl', href: '/animals/2' }]);
  });

  it('translates the toggle and compare tray', async () => {
    const { toggle, tray, fixture } = await setup([{ id: 1, commonName: 'Okapi' }]);

    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(toggle('Okapi').getAttribute('aria-label')).toBe('Okapi aus dem Vergleich entfernen');
    expect(tray()!.querySelector('.compare-tray-label')!.textContent!.trim()).toBe('Vergleich');
  });
});
