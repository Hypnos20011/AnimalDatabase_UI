import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { RandomAnimalService } from './shared/random-animal.service';
import { AnimalService } from './shared/animal.service';
import { AdminKeyService } from './admin/admin-key.service';
import { ExtinctAccessService } from './admin/extinct-access.service';
import { GameAccessService } from './admin/game-access.service';
import { SectionAccessCookieService } from './admin/section-access-cookie.service';

@Component({
  standalone: true,
  template: '<p>Page</p>',
})
class BlankPage {}

describe('App skip link', () => {
  beforeEach(async () => {
    localStorage.clear();
    if (!document.querySelector('base')) {
      const base = document.createElement('base');
      base.setAttribute('href', '/');
      document.head.appendChild(base);
    }
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([
          { path: '', component: BlankPage },
          { path: 'kinds', component: BlankPage },
          { path: 'habitats', component: BlankPage },
          { path: 'animals', component: BlankPage },
          { path: 'animals/:id', component: BlankPage },
        ]),
        { provide: RandomAnimalService, useValue: { open: vi.fn() } },
        { provide: AnimalService, useValue: { getIucnCitation: vi.fn() } },
        {
          provide: AdminKeyService,
          useValue: { unlocked: signal(false), role: signal('none'), lock: vi.fn() },
        },
        { provide: ExtinctAccessService, useValue: { allowed: signal(true) } },
        { provide: GameAccessService, useValue: { visible: signal(false) } },
        {
          provide: SectionAccessCookieService,
          useValue: { open: vi.fn(), error: signal('') },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it.each(['/', '/kinds', '/habitats', '/animals', '/animals/2'] as const)(
    'keeps %s in place and focuses the main content',
    async (url) => {
      const fixture = TestBed.createComponent(App);
      const router = TestBed.inject(Router);
      fixture.detectChanges();
      await router.navigateByUrl(url);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const element = fixture.nativeElement as HTMLElement;
      const skip = element.querySelector<HTMLAnchorElement>('.skip-link')!;
      const main = element.querySelector('main')!;
      const scrollIntoView = vi.fn();
      main.scrollIntoView = scrollIntoView;

      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      skip.dispatchEvent(click);
      fixture.detectChanges();

      expect(click.defaultPrevented).toBe(true);
      expect(router.url).toBe(url);
      expect(location.hash).not.toBe('#main-content');
      expect(document.activeElement).toBe(main);
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    },
  );
});
