import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalListState } from '../animals-list/animal-list-state';
import { FavoritesService } from '../animals-list/favorites.service';
import { RecentlyViewedService } from '../animals-list/recently-viewed.service';
import { SearchService } from '../animals-list/search.service';
import { routes } from '../app.routes';
import { Home } from '../home/home';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { BrowsePage } from './browse-page';

function animal(id: number, patch: Partial<Animal> = {}): Animal {
  return {
    id,
    commonName: `Animal ${id}`,
    scientificName: null,
    taxonomicClass: null,
    habitatTypes: [],
    iucnStatus: null,
    lengthMmMin: null,
    lengthMmMax: null,
    wingspanMmMin: null,
    wingspanMmMax: null,
    legSpanMmMin: null,
    legSpanMmMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    thumbnailUrl: null,
    profile: 'A short profile sentence.',
    status: 'approved',
    createdAt: '2020-01-01T00:00:00',
    ...patch,
  } as unknown as Animal;
}

describe('BrowsePage route switching', () => {
  const animals = [
    animal(1, { taxonomicClass: 'bird', habitatTypes: ['forest'] }),
    animal(2, { taxonomicClass: 'mammal', habitatTypes: ['urban'] }),
  ];

  async function harness() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: '', component: Home },
            routes.find((route) => route.path === 'kinds')!,
            routes.find((route) => route.path === 'habitats')!,
          ],
          withComponentInputBinding(),
        ),
        { provide: AnimalCatalogService, useValue: { publicAnimals: vi.fn(() => of(animals)) } },
        {
          provide: SearchService,
          useValue: { getTop: vi.fn(() => of([])), record: vi.fn(() => of(undefined)) },
        },
        { provide: AnimalListState, useValue: { topSearchDays: signal(30) } },
        { provide: FavoritesService, useValue: { favorites: signal([]) } },
        { provide: RecentlyViewedService, useValue: { recent: signal([]) } },
      ],
    });
    return RouterTestingHarness.create();
  }

  it('switches the same browse page from kinds to habitats and back', async () => {
    const routerHarness = await harness();
    const router = TestBed.inject(Router);

    await routerHarness.navigateByUrl('/kinds', BrowsePage);
    await routerHarness.fixture.whenStable();
    routerHarness.fixture.detectChanges();
    let element = routerHarness.routeNativeElement!;
    expect(element.querySelector('h1')?.textContent).toBe('Kinds');
    expect(element.querySelector<HTMLAnchorElement>('.pill')?.getAttribute('href')).toBe(
      '/animals?class=bird',
    );

    await routerHarness.navigateByUrl('/habitats', BrowsePage);
    await routerHarness.fixture.whenStable();
    routerHarness.fixture.detectChanges();
    element = routerHarness.routeNativeElement!;
    expect(router.url).toBe('/habitats');
    expect(element.querySelector('h1')?.textContent).toBe('Habitats');
    expect(element.querySelector<HTMLAnchorElement>('.pill')?.getAttribute('href')).toBe(
      '/animals?habitat=forest',
    );

    await routerHarness.navigateByUrl('/kinds', BrowsePage);
    await routerHarness.fixture.whenStable();
    routerHarness.fixture.detectChanges();
    element = routerHarness.routeNativeElement!;
    expect(router.url).toBe('/kinds');
    expect(element.querySelector('h1')?.textContent).toBe('Kinds');
    expect(element.querySelector('.browse-count')?.textContent?.trim()).toBe('2 kinds');
  });
});
