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

  it('redirects a collection slug that only differs by case', async () => {
    const routerHarness = await harness();
    const component = await routerHarness.navigateByUrl('/collections/Tiny', AnimalsLanding);

    expect(component).toBeInstanceOf(AnimalsLanding);
    expect(TestBed.inject(Router).url).toBe('/animals');
  });

  it.each(['constructor', 'toString', '__proto__'])(
    'redirects the inherited collection slug %s to the animal list',
    async (slug) => {
      const routerHarness = await harness();
      const component = await routerHarness.navigateByUrl(`/collections/${slug}`, AnimalsLanding);

      expect(component).toBeInstanceOf(AnimalsLanding);
      expect(TestBed.inject(Router).url).toBe('/animals');
    },
  );

  it('defaults to body length when the measure query is omitted or explicit', async () => {
    const routerHarness = await harness();

    await routerHarness.navigateByUrl('/collections/tiny', CollectionPage);
    expect(
      routerHarness.routeNativeElement?.querySelector(
        '.collection-measure-switch [aria-checked="true"]',
      )?.textContent,
    ).toContain('Body length');

    await routerHarness.navigateByUrl('/collections/tiny?measure=length', CollectionPage);
    expect(
      routerHarness.routeNativeElement?.querySelector(
        '.collection-measure-switch [aria-checked="true"]',
      )?.textContent,
    ).toContain('Body length');
  });

  it.each(['', 'foo'])('falls back to body length for measure=%s', async (measure) => {
    const routerHarness = await harness();
    await routerHarness.navigateByUrl(`/collections/tiny?measure=${measure}`, CollectionPage);
    const element = routerHarness.routeNativeElement!;

    expect(element.querySelector('.collection-count')?.textContent).toBe('0 animals');
    expect(
      element.querySelector('.collection-measure-switch [aria-checked="true"]')?.textContent,
    ).toContain('Body length');
  });

  it('loads the wingspan measure directly from the query string', async () => {
    const routerHarness = await harness();
    await routerHarness.navigateByUrl('/collections/tiny?measure=wingspan', CollectionPage);
    const element = routerHarness.routeNativeElement!;

    expect(element.querySelector('.collection-count')?.textContent).toBe('0 animals');
    expect(element.querySelector('.collection-header p')?.textContent).toContain(
      'wingspan of 15 cm or less',
    );
    expect(
      element.querySelector('.collection-measure-switch [aria-checked="true"]')?.textContent,
    ).toContain('Wingspan');
  });

  it('keeps the leg-span segment selected with the normal empty state when no animals match', async () => {
    const routerHarness = await harness();
    await routerHarness.navigateByUrl('/collections/tiny?measure=legspan', CollectionPage);
    const element = routerHarness.routeNativeElement!;

    expect(element.querySelectorAll('.collection-measure-button')).toHaveLength(3);
    expect(element.querySelector('.collection-count')?.textContent).toBe('0 animals');
    expect(element.querySelector('.collection-empty')?.textContent).toContain(
      'No animals match this collection right now.',
    );
    expect(element.querySelector('.collection-header p')?.textContent).toContain(
      'leg span of 15 cm or less',
    );
    expect(
      element.querySelector('.collection-measure-switch [aria-checked="true"]')?.textContent,
    ).toContain('Leg span');
  });

  it('updates the measure query and restores body length when it is cleared', async () => {
    const routerHarness = await harness();
    await routerHarness.navigateByUrl('/animals', AnimalsLanding);
    await routerHarness.navigateByUrl('/collections/tiny', CollectionPage);
    const router = TestBed.inject(Router);
    const element = routerHarness.routeNativeElement!;
    const measureButton = Array.from(
      element.querySelectorAll<HTMLButtonElement>('.collection-measure-button'),
    ).find((button) => button.textContent?.includes('Leg span'))!;

    measureButton.click();
    await routerHarness.fixture.whenStable();
    routerHarness.fixture.detectChanges();

    expect(router.url).toBe('/collections/tiny?measure=legspan');
    expect(
      element.querySelector('.collection-measure-switch [aria-checked="true"]')?.textContent,
    ).toContain('Leg span');

    await router.navigateByUrl('/collections/tiny');
    await routerHarness.fixture.whenStable();
    routerHarness.fixture.detectChanges();

    expect(router.url).toBe('/collections/tiny');
    expect(
      element.querySelector('.collection-measure-switch [aria-checked="true"]')?.textContent,
    ).toContain('Body length');
  });

  it('moves through measure options with arrow keys and keeps one tab stop', async () => {
    const routerHarness = await harness();
    await routerHarness.navigateByUrl('/collections/tiny', CollectionPage);
    const router = TestBed.inject(Router);
    const fixture = routerHarness.fixture;
    const element = routerHarness.routeNativeElement!;
    const group = element.querySelector<HTMLElement>('.collection-measure-switch')!;
    const radios = Array.from(group.querySelectorAll<HTMLButtonElement>('button'));

    expect(group.getAttribute('role')).toBe('radiogroup');
    expect(radios.map((radio) => radio.getAttribute('role'))).toEqual(['radio', 'radio', 'radio']);
    expect(radios.map((radio) => radio.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);

    const press = async (radio: HTMLButtonElement, key: string) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      radio.dispatchEvent(event);
      await fixture.whenStable();
      fixture.detectChanges();
      expect(event.defaultPrevented).toBe(true);
    };

    radios[0].focus();
    await press(radios[0], 'ArrowRight');
    expect(document.activeElement).toBe(radios[1]);
    expect(router.url).toBe('/collections/tiny?measure=wingspan');
    expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    expect(radios.map((radio) => radio.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);

    await press(radios[1], 'ArrowRight');
    expect(document.activeElement).toBe(radios[2]);
    expect(router.url).toBe('/collections/tiny?measure=legspan');
    expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual([
      'false',
      'false',
      'true',
    ]);
    expect(radios.map((radio) => radio.getAttribute('tabindex'))).toEqual(['-1', '-1', '0']);

    await press(radios[2], 'ArrowDown');
    expect(document.activeElement).toBe(radios[0]);
    expect(router.url).toBe('/collections/tiny');

    await press(radios[0], 'ArrowLeft');
    expect(document.activeElement).toBe(radios[2]);
    expect(router.url).toBe('/collections/tiny?measure=legspan');

    await press(radios[2], 'ArrowUp');
    expect(document.activeElement).toBe(radios[1]);
    expect(router.url).toBe('/collections/tiny?measure=wingspan');
  });
});
