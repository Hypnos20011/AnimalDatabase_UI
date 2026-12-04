import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from '../app.routes';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { CollectionPage } from './collection-page';

@Component({
  standalone: true,
  template: '<h1>Animals landing</h1>',
})
class AnimalsLanding {}

describe('collection routes', () => {
  async function harness() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            routes.find((route) => route.path === 'collections/:theme')!,
            { path: 'animals', component: AnimalsLanding },
          ],
          withComponentInputBinding(),
        ),
        { provide: AnimalCatalogService, useValue: { publicAnimals: vi.fn(() => of([])) } },
      ],
    });
    return RouterTestingHarness.create();
  }

  it.each(['at-risk', 'tiny', 'longest'])('resolves the %s collection', async (theme) => {
    const routerHarness = await harness();
    const component = await routerHarness.navigateByUrl(`/collections/${theme}`, CollectionPage);

    expect(component).toBeInstanceOf(CollectionPage);
    expect(TestBed.inject(Router).url).toBe(`/collections/${theme}`);
  });

  it('redirects an unknown collection slug to the animal list', async () => {
    const routerHarness = await harness();
    const component = await routerHarness.navigateByUrl('/collections/nope', AnimalsLanding);

    expect(component).toBeInstanceOf(AnimalsLanding);
    expect(TestBed.inject(Router).url).toBe('/animals');
  });
});
