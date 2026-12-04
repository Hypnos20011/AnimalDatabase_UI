import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { RandomAnimalService } from './shared/random-animal.service';
import { AdminKeyService } from './admin/admin-key.service';
import { AnimalService } from './shared/animal.service';
import { of } from 'rxjs';
import { MissingTranslationCountService } from './shared/missing-translation-count.service';
import { FavoritesService } from './animals-list/favorites.service';
import { LanguageService } from './shared/i18n/language.service';

function activateSummaryWithKeyboard(summary: HTMLElement, key: 'Enter' | ' '): void {
  const eventType = key === 'Enter' ? 'keydown' : 'keyup';
  const event = new KeyboardEvent(eventType, { key, bubbles: true, cancelable: true });
  const notCanceled = summary.dispatchEvent(event) && !event.defaultPrevented;

  // JSDOM does not perform the browser's native keyboard activation for <summary>.
  if (notCanceled) summary.click();
}

describe('App', () => {
  const open = vi.fn();
  const lock = vi.fn();
  const unlocked = signal(false);
  const role = signal<'admin' | 'tester' | 'none'>('none');

  beforeEach(async () => {
    open.mockReset();
    lock.mockReset();
    unlocked.set(false);
    role.set('none');
    localStorage.clear();
    document.documentElement.lang = '';
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: RandomAnimalService, useValue: { open } },
        { provide: AdminKeyService, useValue: { unlocked, role, lock } },
        {
          provide: AnimalService,
          useValue: {
            missingTranslations: vi.fn(() =>
              of([
                { id: 1, commonName: 'Okapi', languages: [] },
                { id: 2, commonName: 'Shoebill', languages: [] },
                { id: 3, commonName: 'Aye-aye', languages: [] },
              ]),
            ),
          },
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
    const navLinks = () => Array.from(element.querySelectorAll<HTMLElement>('.site-nav .nav-link'));
    return { fixture, element, navLinks };
  }

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const { fixture, element } = await render();
    expect(element.querySelector('h1')?.textContent).toContain('Unusual Animals');
  });

  it('shows Kinds, Habitats, Quiz, Random animal and Favorites while locked', async () => {
    const { navLinks } = await render();
    const links = navLinks();

    expect(links.map((link) => link.textContent!.trim())).toEqual([
      'Kinds',
      'Habitats',
      'Quiz',
      'Random animal',
      'Favorites',
    ]);
    expect(links[0].getAttribute('href')).toBe('/#kinds');
    expect(links[1].getAttribute('href')).toBe('/#habitats');
    links[3].click();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('adds Add animal to the top bar once unlocked', async () => {
    role.set('admin');
    unlocked.set(true);
    const { navLinks } = await render();
    const links = navLinks();

    expect(links.map((link) => link.textContent!.trim())).toEqual([
      'Kinds',
      'Habitats',
      'Quiz',
      'Random animal',
      'Favorites',
      'Add animal',
    ]);
    expect(links[5].getAttribute('href')).toBe('/animals/new');
  });

  it('adds Add animal to the top bar for testers', async () => {
    role.set('tester');
    unlocked.set(true);
    const { navLinks } = await render();

    expect(navLinks().map((link) => link.textContent!.trim())).toContain('Add animal');
  });

  it('links Favorites to the filtered list and announces a saved count', async () => {
    const { fixture, element, navLinks } = await render();
    const link = element.querySelector<HTMLAnchorElement>('.favorites-link')!;
    expect(link.getAttribute('href')).toBe('/animals?favorites=1');
    expect(link.getAttribute('aria-label')).toBe('Favorites');
    expect(link.querySelector('.nav-count')).toBeNull();
    expect(navLinks().map((item) => item.textContent!.trim())).toContain('Favorites');

    const favorites = TestBed.inject(FavoritesService);
    favorites.add(1, 'Okapi');
    fixture.detectChanges();
    expect(link.querySelector('.nav-count')?.textContent?.trim()).toBe('1');
    expect(link.getAttribute('aria-label')).toBe('Favorites, 1 saved');
    favorites.add(2, 'Shoebill');
    fixture.detectChanges();
    expect(link.querySelector('.nav-count')?.textContent?.trim()).toBe('2');
    expect(link.getAttribute('aria-label')).toBe('Favorites, 2 saved');
  });

  it('shows the Commons link and collapsed licence disclosure after the main content', async () => {
    const { fixture, element } = await render();
    const imageLink = element.querySelector<HTMLAnchorElement>('.footer-images')!;
    const main = element.querySelector('main')!;
    const footer = element.querySelector('footer.site-footer')!;
    const disclosure = element.querySelector<HTMLDetailsElement>('.footer-licences')!;
    expect(imageLink.textContent?.trim()).toBe('Images from Wikimedia Commons');
    expect(imageLink.getAttribute('href')).toBe('https://commons.wikimedia.org');
    expect(imageLink.getAttribute('target')).toBe('_blank');
    expect(imageLink.getAttribute('rel')).toContain('noopener');
    expect(main.nextElementSibling).toBe(footer);
    expect(disclosure.open).toBe(false);
    expect(disclosure.querySelector('summary')?.textContent?.trim()).toBe('Licences and credits');
    expect(element.querySelector('.site-footer .site-credits')?.textContent).toContain('CC BY-SA');
    expect(element.querySelector('main .site-credits')).toBeNull();

    const i18n = TestBed.inject(LanguageService);
    i18n.setLanguage('de');
    fixture.detectChanges();
    expect(disclosure.querySelector('summary')?.textContent?.trim()).toBe('Lizenzen und Quellen');
    i18n.setLanguage('fr');
    fixture.detectChanges();
    expect(disclosure.querySelector('summary')?.textContent?.trim()).toBe('Licences et crédits');
    i18n.setLanguage('en');
  });

  it('uses a decorative chevron that follows the native licence disclosure', async () => {
    const { fixture, element } = await render();
    const disclosure = element.querySelector<HTMLDetailsElement>('.footer-licences')!;
    const summary = disclosure.querySelector('summary')!;
    const chevron = summary.querySelector<SVGElement>('.footer-licences-chevron')!;

    expect(chevron.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('.site-footer')?.textContent).not.toMatch(/[⌄⌃]/);
    expect(disclosure.open).toBe(false);
    expect(getComputedStyle(chevron).transform).toBe('none');

    summary.click();
    fixture.detectChanges();
    expect(disclosure.open).toBe(true);
    expect(getComputedStyle(chevron).transform).toBe('rotate(180deg)');

    summary.click();
    fixture.detectChanges();
    expect(disclosure.open).toBe(false);
    expect(getComputedStyle(chevron).transform).toBe('none');
  });

  it('toggles the licence disclosure with Enter and Space activation', async () => {
    const { fixture, element } = await render();
    const disclosure = element.querySelector<HTMLDetailsElement>('.footer-licences')!;
    const summary = disclosure.querySelector('summary')!;

    expect(summary.tagName).toBe('SUMMARY');
    expect(disclosure.open).toBe(false);

    activateSummaryWithKeyboard(summary, 'Enter');
    fixture.detectChanges();
    expect(disclosure.open).toBe(true);

    activateSummaryWithKeyboard(summary, ' ');
    fixture.detectChanges();
    expect(disclosure.open).toBe(false);
  });

  it('has a quiet Admin link in the footer while locked', async () => {
    const { element } = await render();
    const link = element.querySelector<HTMLAnchorElement>('.site-footer .admin')!;

    expect(link.textContent!.trim()).toBe('Admin');
    expect(link.getAttribute('href')).toBe('/admin');
    expect(element.querySelector('.site-footer .lock')).toBeNull();
    expect(element.querySelector('.site-footer .stats')).toBeNull();
  });

  it('keeps the Admin footer link and shows Lock once unlocked', async () => {
    role.set('admin');
    unlocked.set(true);
    const { element } = await render();
    const lockButton = element.querySelector<HTMLButtonElement>('.site-footer .lock')!;

    expect(lockButton.textContent!.trim()).toBe('Lock');
    expect(element.querySelector('.site-footer .admin')?.getAttribute('href')).toBe('/admin');
    expect(element.querySelector('.site-footer .stats')?.textContent?.trim()).toBe('Stats');
    expect(element.querySelector('.site-footer .stats')?.getAttribute('href')).toBe('/stats');
    expect(element.querySelector('.site-footer .stats')?.getAttribute('aria-current')).toBeNull();
    lockButton.click();
    expect(lock).toHaveBeenCalledTimes(1);
  });

  it('hides the Admin footer link but keeps Lock for testers', async () => {
    role.set('tester');
    unlocked.set(true);
    const { element } = await render();

    expect(element.querySelector('.site-footer .admin')).toBeNull();
    expect(element.querySelector('.site-footer .stats')?.textContent?.trim()).toBe('Stats');
    expect(element.querySelector('.site-footer .stats')?.getAttribute('href')).toBe('/stats');
    expect(
      element.querySelector<HTMLButtonElement>('.site-footer .lock')?.textContent?.trim(),
    ).toBe('Lock');
  });

  it('shows the unlocked missing-translation badge only for positive counts', async () => {
    const { fixture, element } = await render();
    const count = TestBed.inject(MissingTranslationCountService).count;
    const missingTranslations = TestBed.inject(AnimalService).missingTranslations;

    expect(element.querySelector('.site-footer .missing-count')).toBeNull();

    role.set('tester');
    unlocked.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(element.querySelector('.site-footer .missing-count')).toBeNull();
    expect(missingTranslations).not.toHaveBeenCalled();

    role.set('admin');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const unlockedBadge = element.querySelector('.site-footer .missing-count');
    expect(unlockedBadge?.textContent?.trim()).toBe('3');
    expect(missingTranslations).toHaveBeenCalledOnce();

    count.set(0);
    fixture.detectChanges();
    expect(element.querySelector('.site-footer .missing-count')).toBeNull();
  });

  describe('language switch', () => {
    afterEach(() => localStorage.clear());

    function button(element: HTMLElement): HTMLButtonElement {
      return element.querySelector<HTMLButtonElement>('button.lang-button')!;
    }

    function menu(element: HTMLElement): HTMLElement {
      return element.querySelector<HTMLElement>('#lang-menu')!;
    }

    function items(element: HTMLElement): HTMLButtonElement[] {
      return Array.from(
        menu(element).querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'),
      );
    }

    async function open(
      fixture: { detectChanges(): void; whenStable(): Promise<void> },
      element: HTMLElement,
    ) {
      button(element).click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    it('offers English, Deutsch and Français from a closed menu', async () => {
      const { element } = await render();

      expect(button(element).getAttribute('aria-expanded')).toBe('false');
      expect(button(element).getAttribute('aria-haspopup')).toBe('menu');
      expect(button(element).textContent).toContain('EN');
      expect(menu(element).classList.contains('is-open')).toBe(false);
      expect(items(element).map((item) => item.getAttribute('aria-label'))).toEqual([
        'English',
        'Deutsch',
        'Français',
      ]);
      expect(items(element).map((item) => item.querySelector('.code')!.textContent)).toEqual([
        'EN',
        'DE',
        'FR',
      ]);
    });

    it('starts on English with English texts', async () => {
      const { element, navLinks } = await render();
      expect(button(element).getAttribute('aria-label')).toBe('Language, English');
      expect(items(element)[0].getAttribute('aria-checked')).toBe('true');
      expect(navLinks().map((l) => l.textContent!.trim())).toEqual([
        'Kinds',
        'Habitats',
        'Quiz',
        'Random animal',
        'Favorites',
      ]);
    });

    it('switches the header and footer to German when Deutsch is picked', async () => {
      const { fixture, element, navLinks } = await render();
      await open(fixture, element);
      items(element)[1].click();
      fixture.detectChanges();

      expect(navLinks().map((l) => l.textContent!.trim())).toEqual([
        'Tierklassen',
        'Lebensräume',
        'Quiz',
        'Zufälliges Tier',
        'Favoriten',
      ]);
      expect(element.querySelector('.site-nav')!.getAttribute('aria-label')).toBe('Schnellzugriff');
      expect(button(element).getAttribute('aria-label')).toBe('Sprache, Deutsch');
      expect(button(element).textContent).toContain('DE');
      expect(menu(element).classList.contains('is-open')).toBe(false);
      expect(document.activeElement).toBe(button(element));
      expect(localStorage.getItem('language')).toBe('de');
      expect(document.documentElement.lang).toBe('de');
    });

    it('shows German immediately when German was stored', async () => {
      localStorage.setItem('language', 'de');
      const { element, navLinks } = await render();
      expect(button(element).textContent).toContain('DE');
      expect(button(element).getAttribute('aria-label')).toBe('Sprache, Deutsch');
      expect(items(element)[1].getAttribute('aria-checked')).toBe('true');
      expect(navLinks().map((l) => l.textContent!.trim())).toEqual([
        'Tierklassen',
        'Lebensräume',
        'Quiz',
        'Zufälliges Tier',
        'Favoriten',
      ]);
    });

    it('moves through the menu with the keyboard and closes on Escape', async () => {
      const { fixture, element } = await render();
      button(element).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
      );
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(menu(element).classList.contains('is-open')).toBe(true);
      expect(document.activeElement).toBe(items(element)[0]);

      menu(element).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
      );
      expect(document.activeElement).toBe(items(element)[1]);
      menu(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
      expect(document.activeElement).toBe(items(element)[0]);
      menu(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
      expect(document.activeElement).toBe(items(element)[2]);

      menu(element).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      fixture.detectChanges();
      expect(menu(element).classList.contains('is-open')).toBe(false);
      expect(document.activeElement).toBe(button(element));
    });

    it('closes the menu when the click is outside it', async () => {
      const { fixture, element } = await render();
      await open(fixture, element);
      expect(menu(element).classList.contains('is-open')).toBe(true);

      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();
      expect(menu(element).classList.contains('is-open')).toBe(false);
    });

    it('uses the French language label', async () => {
      localStorage.setItem('language', 'fr');
      const { element } = await render();
      expect(button(element).getAttribute('aria-label')).toBe('Langue, Français');
      expect(button(element).textContent).toContain('FR');
    });

    it('translates the unlocked footer', async () => {
      localStorage.setItem('language', 'de');
      role.set('admin');
      unlocked.set(true);
      const { element } = await render();
      expect(element.querySelector('.site-footer .footer-note')!.textContent!.trim()).toBe(
        'Bearbeiten freigeschaltet',
      );
      expect(element.querySelector('.site-footer .lock')!.textContent!.trim()).toBe('Sperren');
    });
  });
});
