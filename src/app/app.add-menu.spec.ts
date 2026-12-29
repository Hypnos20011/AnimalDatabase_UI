import { TestBed } from '@angular/core/testing';
import { computed, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { RandomAnimalService } from './shared/random-animal.service';
import { AdminKeyService } from './admin/admin-key.service';
import { ExtinctAccessService } from './admin/extinct-access.service';
import { GameAccessService } from './admin/game-access.service';
import { SectionAccessCookieService } from './admin/section-access-cookie.service';

describe('App add menu', () => {
  const unlocked = signal(false);
  const role = signal<'admin' | 'tester' | 'none'>('none');
  const serverAllowed = signal(true);
  const extinctAllowed = computed(() => serverAllowed() || role() === 'admin');
  const gameAccess = signal<{ adminOnly: boolean; allowed: boolean } | null>(null);
  const gameVisible = computed(
    () => role() === 'admin' || (gameAccess()?.adminOnly === false && gameAccess()?.allowed === true),
  );
  const openSection = vi.fn();
  const sectionError = signal('');

  beforeEach(async () => {
    unlocked.set(false);
    role.set('none');
    serverAllowed.set(true);
    gameAccess.set(null);
    openSection.mockReset();
    sectionError.set('');
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: RandomAnimalService, useValue: { open: vi.fn() } },
        { provide: AdminKeyService, useValue: { unlocked, role, lock: vi.fn() } },
        {
          provide: ExtinctAccessService,
          useValue: {
            allowed: extinctAllowed,
            access: computed(() => ({ adminOnly: !serverAllowed(), allowed: serverAllowed() })),
          },
        },
        { provide: GameAccessService, useValue: { visible: gameVisible, access: gameAccess } },
        {
          provide: SectionAccessCookieService,
          useValue: { open: openSection, error: sectionError },
        },
      ],
    }).compileComponents();
  });

  async function render() {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return { fixture, element };
  }

  function desktopMenu(element: HTMLElement): HTMLElement {
    const menu = element.querySelector<HTMLElement>('.site-nav app-add-menu');
    if (!menu) throw new Error('desktop add menu was not rendered');
    return menu;
  }

  function toggle(menu: HTMLElement): HTMLButtonElement {
    const button = menu.querySelector<HTMLButtonElement>('.add-menu-toggle');
    if (!button) throw new Error('add menu toggle was not rendered');
    return button;
  }

  function options(menu: HTMLElement): HTMLAnchorElement[] {
    return Array.from(menu.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]'));
  }

  function press(target: HTMLElement, key: string, shiftKey = false): void {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, shiftKey }),
    );
  }

  async function unlock(nextRole: 'admin' | 'tester' = 'admin') {
    role.set(nextRole);
    unlocked.set(true);
    return render();
  }

  it('hides extinct links for a visitor while the server lock is on', async () => {
    serverAllowed.set(false);
    const { fixture, element } = await render();

    expect(element.querySelector('app-add-menu')).toBeNull();
    expect(element.querySelector('.site-nav [role="menu"]')).toBeNull();
    expect(element.querySelector('.site-nav a[href="/extinct/"]')).toBeNull();
    expect(element.querySelector('.site-nav a[href="/game/"]')).toBeNull();

    element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!.click();
    fixture.detectChanges();
    expect(element.querySelector('#mobile-navigation app-add-menu')).toBeNull();
    expect(element.querySelector('#mobile-navigation a[href="/extinct/"]')).toBeNull();
    expect(element.querySelector('#mobile-navigation a[href="/game/"]')).toBeNull();
  });

  it('keeps extinct links and the Add entry available to admins while the server lock is on', async () => {
    serverAllowed.set(false);
    const { fixture, element } = await unlock('admin');

    expect(element.querySelector('.site-nav a[href="/extinct/"]')?.textContent?.trim()).toBe(
      'Extinct animals',
    );
    expect(element.querySelector('.site-nav a[href="/game/"]')?.textContent?.trim()).toBe(
      'Expeditions',
    );
    const menu = desktopMenu(element);
    toggle(menu).click();
    fixture.detectChanges();
    expect(options(menu).map((option) => option.textContent?.trim())).toEqual([
      'Animal',
      'Extinct animal',
    ]);
  });

  it('hides the extinct entry for testers and keeps keyboard navigation on one item', async () => {
    serverAllowed.set(false);
    const { fixture, element } = await unlock('tester');
    const menu = desktopMenu(element);
    const button = toggle(menu);

    expect(element.querySelector('.site-nav a[href="/extinct/"]')).toBeNull();
    expect(element.querySelector('.site-nav a[href="/game/"]')).toBeNull();
    element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!.click();
    fixture.detectChanges();
    expect(element.querySelector('#mobile-navigation a[href="/extinct/"]')).toBeNull();
    expect(element.querySelector('#mobile-navigation a[href="/game/"]')).toBeNull();
    button.focus();
    press(button, 'ArrowDown');
    fixture.detectChanges();
    await fixture.whenStable();

    const [animal] = options(menu);
    expect(options(menu).map((option) => option.textContent?.trim())).toEqual(['Animal']);
    expect(document.activeElement).toBe(animal);
    press(animal, 'ArrowDown');
    expect(document.activeElement).toBe(animal);
    press(animal, 'ArrowUp');
    expect(document.activeElement).toBe(animal);
    press(animal, 'Tab');
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows extinct links for everyone when the server reports that the lock is off', async () => {
    serverAllowed.set(true);
    gameAccess.set({ adminOnly: false, allowed: true });
    const { fixture, element } = await render();

    expect(element.querySelector('.site-nav a[href="/extinct/"]')?.textContent?.trim()).toBe(
      'Extinct animals',
    );
    expect(element.querySelector('.site-nav a[href="/game/"]')?.textContent?.trim()).toBe(
      'Expeditions',
    );
    element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!.click();
    fixture.detectChanges();
    expect(
      element.querySelector('#mobile-navigation a[href="/extinct/"]')?.textContent?.trim(),
    ).toBe('Extinct animals');
    expect(element.querySelector('#mobile-navigation a[href="/game/"]')?.textContent?.trim()).toBe(
      'Expeditions',
    );
  });

  it('shows the game to an unlocked tester when the server reports that the lock is off', async () => {
    gameAccess.set({ adminOnly: false, allowed: true });
    const { element } = await unlock('tester');

    expect(element.querySelector('.site-nav a[href="/game/"]')?.textContent?.trim()).toBe(
      'Expeditions',
    );
  });

  it('lets a public section stay reachable when the access cookie grant fails', async () => {
    serverAllowed.set(true);
    gameAccess.set({ adminOnly: false, allowed: true });
    const { element } = await render();

    element.querySelector<HTMLAnchorElement>('.site-nav a[href="/extinct/"]')!.click();
    expect(openSection).toHaveBeenLastCalledWith('extinct', '/extinct/', true);

    element.querySelector<HTMLAnchorElement>('.site-nav a[href="/game/"]')!.click();
    expect(openSection).toHaveBeenLastCalledWith('game', '/game/', true);
  });

  it('lets a public extinct Add-menu entry stay reachable when the cookie grant fails', async () => {
    serverAllowed.set(true);
    const { fixture, element } = await unlock('admin');
    const menu = desktopMenu(element);
    toggle(menu).click();
    fixture.detectChanges();
    const extinct = options(menu)[1];
    extinct.addEventListener('click', (event) => event.preventDefault());
    extinct.click();

    expect(openSection).toHaveBeenLastCalledWith('extinct', '/extinct/new', true);
  });

  it('lets public mobile section links stay reachable when the cookie grant fails', async () => {
    serverAllowed.set(true);
    gameAccess.set({ adminOnly: false, allowed: true });
    const { fixture, element } = await render();
    element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!.click();
    fixture.detectChanges();

    element.querySelector<HTMLAnchorElement>('#mobile-navigation a[href="/extinct/"]')!.click();
    expect(openSection).toHaveBeenLastCalledWith('extinct', '/extinct/', true);

    element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLAnchorElement>('#mobile-navigation a[href="/game/"]')!.click();
    expect(openSection).toHaveBeenLastCalledWith('game', '/game/', true);
  });

  it('grants access before following mobile game and extinct links', async () => {
    serverAllowed.set(false);
    const { fixture, element } = await unlock('admin');
    element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!.click();
    fixture.detectChanges();

    element.querySelector<HTMLAnchorElement>('#mobile-navigation a[href="/game/"]')!.click();
    expect(openSection).toHaveBeenLastCalledWith('game', '/game/', false);

    element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLAnchorElement>('#mobile-navigation a[href="/extinct/"]')!.click();
    expect(openSection).toHaveBeenLastCalledWith('extinct', '/extinct/', false);
  });

  it('grants access before following game and extinct links', async () => {
    serverAllowed.set(false);
    const { fixture, element } = await unlock('admin');

    const game = element.querySelector<HTMLAnchorElement>('.site-nav a[href="/game/"]')!;
    game.click();
    expect(openSection).toHaveBeenLastCalledWith('game', '/game/', false);

    const extinct = element.querySelector<HTMLAnchorElement>('.site-nav a[href="/extinct/"]')!;
    extinct.click();
    expect(openSection).toHaveBeenLastCalledWith('extinct', '/extinct/', false);

    const menu = desktopMenu(element);
    toggle(menu).click();
    fixture.detectChanges();
    element.querySelector<HTMLAnchorElement>('.site-nav [role="menuitem"][href="/extinct/new"]')!
      .click();
    expect(openSection).toHaveBeenLastCalledWith('extinct', '/extinct/new', false);
  });

  it('shows section grant errors from navigation and the Add menu', async () => {
    serverAllowed.set(false);
    const { fixture, element } = await unlock('admin');
    const navigateByUrl = vi
      .spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockResolvedValue(true);

    openSection.mockImplementationOnce((section: string) => {
      sectionError.set(
        section === 'game'
          ? 'Could not open the game section. Try again.'
          : 'Could not open the extinct animals section. Try again.',
      );
    });
    element.querySelector<HTMLAnchorElement>('.site-nav a[href="/game/"]')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.section-access-error')?.textContent).toContain(
      'Could not open the game section',
    );

    sectionError.set('');
    const menu = desktopMenu(element);
    toggle(menu).click();
    fixture.detectChanges();
    openSection.mockImplementationOnce((section: string) => {
      sectionError.set(
        section === 'game'
          ? 'Could not open the game section. Try again.'
          : 'Could not open the extinct animals section. Try again.',
      );
    });
    element.querySelector<HTMLAnchorElement>('.site-nav [role="menuitem"][href="/extinct/new"]')!
      .click();
    fixture.detectChanges();
    expect(element.querySelector('.section-access-error')?.textContent).toContain(
      'Could not open the extinct animals section',
    );
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it.each(['admin', 'tester'] as const)(
    'opens and closes Add for an unlocked %s',
    async (nextRole) => {
      const { fixture, element } = await unlock(nextRole);
      const menu = desktopMenu(element);
      const button = toggle(menu);

      expect(button.textContent?.trim()).toBe('Add');
      expect(button.getAttribute('aria-haspopup')).toBe('menu');
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.querySelector('svg.add-menu-chevron')?.getAttribute('aria-hidden')).toBe(
        'true',
      );
      expect(options(menu)).toHaveLength(0);

      button.click();
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('true');
      expect(options(menu).map((option) => option.textContent?.trim())).toEqual([
        'Animal',
        'Extinct animal',
      ]);

      button.click();
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(options(menu)).toHaveLength(0);
    },
  );

  it('closes on Escape and returns focus to Add', async () => {
    const { fixture, element } = await unlock();
    const menu = desktopMenu(element);
    const button = toggle(menu);
    button.click();
    fixture.detectChanges();
    options(menu)[0].focus();

    press(options(menu)[0], 'Escape');
    fixture.detectChanges();

    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(options(menu)).toHaveLength(0);
    expect(document.activeElement).toBe(button);
  });

  it('closes when a click lands outside the menu', async () => {
    const { fixture, element } = await unlock();
    const menu = desktopMenu(element);
    const button = toggle(menu);
    button.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');

    element.querySelector('h1')!.click();
    fixture.detectChanges();

    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(options(menu)).toHaveLength(0);
  });

  it('offers Animal as an in-app route and Extinct animal as a full-page link', async () => {
    const { fixture, element } = await unlock();
    const router = TestBed.inject(Router);
    const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const menu = desktopMenu(element);
    toggle(menu).click();
    fixture.detectChanges();
    const [animal, _extinct] = options(menu);

    expect(animal.getAttribute('href')).toBe('/animals/new');
    expect(animal.textContent?.trim()).toBe('Animal');
    animal.click();
    fixture.detectChanges();
    expect(navigateByUrl).toHaveBeenCalledTimes(1);
    expect(options(menu)).toHaveLength(0);

    toggle(menu).click();
    fixture.detectChanges();
    const reopened = options(menu)[1];
    expect(reopened.getAttribute('href')).toBe('/extinct/new');
    expect(reopened.textContent?.trim()).toBe('Extinct animal');
    reopened.addEventListener('click', (event) => event.preventDefault());
    reopened.click();
    fixture.detectChanges();
    expect(navigateByUrl).toHaveBeenCalledTimes(1);
    expect(options(menu)).toHaveLength(0);
  });

  it('moves focus with Arrow keys and Tab, then closes when Tab leaves', async () => {
    const { fixture, element } = await unlock();
    const menu = desktopMenu(element);
    const button = toggle(menu);
    button.focus();
    press(button, 'ArrowDown');
    fixture.detectChanges();
    await fixture.whenStable();

    const [animal, extinct] = options(menu);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(animal);

    press(animal, 'ArrowDown');
    expect(document.activeElement).toBe(extinct);
    press(extinct, 'ArrowUp');
    expect(document.activeElement).toBe(animal);

    press(animal, 'Tab', true);
    expect(document.activeElement).toBe(button);
    press(button, 'Tab');
    expect(document.activeElement).toBe(animal);
    press(animal, 'Tab');
    expect(document.activeElement).toBe(extinct);
    press(extinct, 'Tab');
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(options(menu)).toHaveLength(0);
  });

  it('works inside the mobile menu and closes that menu after a choice', async () => {
    const { fixture, element } = await unlock();
    element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!.click();
    fixture.detectChanges();
    const sheet = element.querySelector<HTMLElement>('#mobile-navigation')!;
    const menu = sheet.querySelector<HTMLElement>('app-add-menu')!;
    const button = toggle(menu);

    expect(sheet.querySelector('a[href="/extinct/"]')?.textContent?.trim()).toBe('Extinct animals');
    button.click();
    fixture.detectChanges();
    expect(options(menu).map((option) => option.getAttribute('href'))).toEqual([
      '/animals/new',
      '/extinct/new',
    ]);

    press(button, 'Escape');
    fixture.detectChanges();
    expect(element.querySelector('#mobile-navigation')).not.toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');

    button.click();
    fixture.detectChanges();
    const extinct = options(menu)[1];
    extinct.addEventListener('click', (event) => event.preventDefault());
    extinct.click();
    fixture.detectChanges();
    expect(element.querySelector('#mobile-navigation')).toBeNull();
  });
});
