import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';
import { FAVORITES_STORAGE, FavoriteItem, FavoritesService } from './favorites.service';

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

function favorite(id: number, commonName: string, starredAt: string): FavoriteItem {
  return { id, commonName, starredAt };
}

describe('AnimalsList favorites', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function setup(options: { seed?: FavoriteItem[]; data?: Animal[]; fail?: boolean } = {}) {
    if (options.seed) {
      localStorage.setItem(FAVORITES_STORAGE, JSON.stringify(options.seed));
    }
    const getAll = vi.fn(() =>
      options.fail ? throwError(() => new Error('down')) : of(options.data ?? animals),
    );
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
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const rowNames = () =>
      Array.from(element.querySelectorAll('.list-tile .card-name')).map((name) =>
        name.textContent!.trim(),
      );
    const star = (name: string) =>
      Array.from(element.querySelectorAll<HTMLLIElement>('.list-tile'))
        .find((tile) => tile.querySelector('.card-name')!.textContent!.trim() === name)!
        .querySelector<HTMLButtonElement>('.favorite-toggle')!;
    const chip = () => element.querySelector<HTMLButtonElement>('button.favorites-chip')!;
    const favorites = TestBed.inject(FavoritesService);
    return { fixture, element, rowNames, star, chip, favorites };
  }

  it('shows the favorites empty state when the favorites-only filter has no matches', async () => {
    const { fixture, element, chip, rowNames } = await setup();
    chip().click();
    fixture.detectChanges();

    expect(element.querySelector('.list-empty')!.textContent).toContain('No favorites yet.');
    expect(rowNames()).toEqual([]);
  });

  it('hides missing favorites without deleting stored entries', async () => {
    const { fixture, chip, rowNames, favorites } = await setup({
      seed: [
        favorite(1, 'Okapi', '2026-11-01T10:00:00.000Z'),
        favorite(99, 'Ghost', '2026-11-02T10:00:00.000Z'),
      ],
    });
    chip().click();
    fixture.detectChanges();

    expect(rowNames()).toEqual(['Okapi']);
    expect(favorites.favorites().map((item) => item.id)).toEqual([99, 1]);
    expect(JSON.parse(localStorage.getItem(FAVORITES_STORAGE)!)).toHaveLength(2);
  });

  it('keeps stored favorites when the animals fail to load', async () => {
    const { element, favorites } = await setup({
      fail: true,
      seed: [favorite(1, 'Okapi', '2026-11-01T10:00:00.000Z')],
    });

    expect(element.querySelector('.list-error')).not.toBeNull();
    expect(favorites.favorites()).toHaveLength(1);
  });

  it('stars and unstars an animal from its row', async () => {
    const { fixture, star, favorites } = await setup();
    const button = star('Axolotl');

    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-label')).toBe('Add Axolotl to favorites');
    expect(button.closest('a')).toBeNull();

    button.click();
    fixture.detectChanges();

    expect(favorites.isFavorite(2)).toBe(true);
    expect(star('Axolotl').getAttribute('aria-pressed')).toBe('true');
    expect(star('Axolotl').getAttribute('aria-label')).toBe('Remove Axolotl from favorites');
    expect(star('Axolotl').textContent!.trim()).toBe('★');

    star('Axolotl').click();
    fixture.detectChanges();

    expect(favorites.isFavorite(2)).toBe(false);
    expect(star('Axolotl').textContent!.trim()).toBe('☆');
  });

  it('uses plain icon controls in card and compact views', async () => {
    const { fixture, element } = await setup();
    const expectPlainIcons = () => {
      const buttons = Array.from(
        element.querySelectorAll<HTMLButtonElement>('.tile-actions button'),
      );
      expect(buttons.length).toBeGreaterThan(0);
      for (const button of buttons) {
        expect(button.classList).toContain('icon-button');
        expect(button.classList).not.toContain('pill');
      }
    };

    expectPlainIcons();

    fixture.componentInstance.listView.set('compact');
    fixture.detectChanges();
    expectPlainIcons();
    const compactFavorite = element.querySelector<HTMLButtonElement>(
      '.list-entry .favorite-toggle',
    )!;
    expect(compactFavorite.getAttribute('aria-pressed')).toBe('false');
    expect(compactFavorite.getAttribute('aria-label')).toBe('Add Axolotl to favorites');
    expect(compactFavorite.closest('a')).toBeNull();
    compactFavorite.click();
    fixture.detectChanges();
    expect(
      element.querySelector('.list-entry .favorite-toggle')?.getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('shows class, habitat and family chips in the compact row under the name', async () => {
    const { fixture, element } = await setup({
      data: [
        {
          ...animals[0],
          family: 'Giraffidae',
          taxonomicClass: 'mammal',
          habitatTypes: ['forest'],
          thumbnailUrl: 'https://example.test/okapi.webp',
        },
      ],
    });
    fixture.componentInstance.listView.set('compact');
    fixture.detectChanges();

    const row = element.querySelector('.list-entry app-animal-row')!;
    expect(row.querySelector('.collection-name')?.textContent?.trim()).toBe('Okapi');
    expect(
      Array.from(row.querySelectorAll('.collection-chip')).map((chip) => chip.textContent?.trim()),
    ).toEqual(['Mammal', 'Forest', 'Giraffidae']);
    const image = row.querySelector<HTMLImageElement>('.collection-thumbnail img');
    expect(image).not.toBeNull();
    expect(image?.style.objectPosition).toBe('50% 22%');
  });

  it('shows the profile, status and controls in a compact row without nesting buttons in the link', async () => {
    const profile = 'A quiet forest mammal known for its striking coat.';
    const { fixture, element } = await setup({
      data: [
        {
          ...animals[0],
          profile,
          iucnStatus: 'endangered',
        },
      ],
    });
    fixture.componentInstance.listView.set('compact');
    fixture.detectChanges();

    const entry = element.querySelector('.list-entry')!;
    const row = entry.querySelector('app-animal-row')!;
    const actions = entry.querySelector('.compact-row-actions')!;
    const status = actions.querySelector('.compact-stat')!;

    expect(row.querySelector('.collection-row')?.classList.contains('is-compact')).toBe(true);
    expect(row.querySelector('.collection-line')?.textContent?.trim()).toBe(profile);
    expect(status.textContent?.trim()).toBe('Endangered');
    expect(status.getAttribute('data-status')).toBe('endangered');
    expect(actions.querySelector('.favorite-toggle')?.closest('a')).toBeNull();
    expect(actions.querySelector('.compare-toggle')?.closest('a')).toBeNull();
  });

  it('shows only favorites when the favorites chip is on', async () => {
    const { fixture, chip, rowNames } = await setup({
      seed: [favorite(3, 'Tapir', '2026-11-01T10:00:00.000Z')],
    });

    expect(chip().textContent!.trim()).toBe('Favorites only');
    expect(chip().classList.contains('pill')).toBe(true);
    expect(rowNames()).toHaveLength(3);

    chip().click();
    fixture.detectChanges();

    expect(chip().getAttribute('aria-pressed')).toBe('true');
    expect(rowNames()).toEqual(['Tapir']);
    expect(fixture.componentInstance.activeFilterCount()).toBe(1);
  });

  it('clear all also turns off the favorites chip', async () => {
    const { fixture, element, chip, rowNames } = await setup({
      seed: [favorite(3, 'Tapir', '2026-11-01T10:00:00.000Z')],
    });
    chip().click();
    fixture.detectChanges();

    element.querySelector<HTMLButtonElement>('.active-filters button.clear')!.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.favoritesOnly()).toBe(false);
    expect(chip().getAttribute('aria-pressed')).toBe('false');
    expect(rowNames()).toHaveLength(3);
  });
});
