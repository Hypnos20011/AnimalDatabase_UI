import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { App } from './app';
import { RandomAnimalService } from './shared/random-animal.service';
import { AnimalService } from './shared/animal.service';
import { AdminKeyService } from './admin/admin-key.service';
import { ExtinctAccessService } from './admin/extinct-access.service';
import { GameAccessService } from './admin/game-access.service';
import { SectionAccessCookieService } from './admin/section-access-cookie.service';
import { FavoritesService } from './animals-list/favorites.service';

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
  const getIucnCitation = vi.fn(() =>
    of({ redListVersion: null as string | null, citation: null as string | null }),
  );
  const unlocked = signal(false);
  const role = signal<'admin' | 'tester' | 'none'>('none');
  const extinctAllowed = signal(true);
  const gameVisible = signal(false);
  const openSection = vi.fn();
  const sectionError = signal('');

  beforeEach(async () => {
    open.mockReset();
    lock.mockReset();
    getIucnCitation.mockReset();
    getIucnCitation.mockReturnValue(of({ redListVersion: null, citation: null }));
    unlocked.set(false);
    role.set('none');
    gameVisible.set(false);
    openSection.mockReset();
    sectionError.set('');
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: RandomAnimalService, useValue: { open } },
        { provide: AnimalService, useValue: { getIucnCitation } },
        { provide: AdminKeyService, useValue: { unlocked, role, lock } },
        { provide: ExtinctAccessService, useValue: { allowed: extinctAllowed } },
        { provide: GameAccessService, useValue: { visible: gameVisible } },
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

  it('shows Animals, Kinds, Habitats, Regions, Quiz, Extinct animals, Random animal and Favorites', async () => {
    const { navLinks } = await render();
    const links = navLinks();

    expect(links.map((link) => link.textContent!.trim())).toEqual([
      'Animals',
      'Kinds',
      'Habitats',
      'Regions',
      'Quiz',
      'Extinct animals',
      'Random animal',
      'Favorites',
    ]);
    expect(links[0].getAttribute('href')).toBe('/animals');
    expect(links[1].getAttribute('href')).toBe('/kinds');
    expect(links[2].getAttribute('href')).toBe('/habitats');
    expect(links[3].getAttribute('href')).toBe('/#regions');
    expect(links[5].getAttribute('href')).toBe('/extinct/');
    links[6].click();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('offers a skip link to the main content', async () => {
    const { element } = await render();
    const skip = element.querySelector<HTMLAnchorElement>('.skip-link')!;
    const main = element.querySelector('main')!;

    expect(skip.textContent?.trim()).toBe('Skip to content');
    expect(skip.getAttribute('href')).toBe('#main-content');
    expect(main.id).toBe('main-content');
    expect(main.getAttribute('tabindex')).toBe('-1');

    skip.click();
    expect(document.activeElement).toBe(main);
  });

  it('opens the mobile action menu, closes on Escape, and returns focus to its toggle', async () => {
    const { fixture, element } = await render();
    const toggle = element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!;

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('#mobile-navigation .nav-link')?.textContent?.trim()).toBe(
      'Animals',
    );
    expect(
      Array.from(element.querySelectorAll<HTMLAnchorElement>('#mobile-navigation a.nav-link')).map(
        (link) => [link.textContent?.trim(), link.getAttribute('href')],
      ),
    ).toEqual([
      ['Animals', '/animals'],
      ['Kinds', '/kinds'],
      ['Habitats', '/habitats'],
      ['Regions', '/#regions'],
      ['Quiz', '/quiz'],
      ['Extinct animals', '/extinct/'],
      ['Favorites', '/animals?favorites=1'],
      ['Admin', '/admin'],
    ]);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(element.querySelector('#mobile-navigation')).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('shows the mobile Admin link except for tester role', async () => {
    role.set('admin');
    let { fixture, element } = await render();
    element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!.click();
    fixture.detectChanges();
    expect(element.querySelector('#mobile-navigation .mobile-admin-link')).not.toBeNull();

    role.set('tester');
    ({ fixture, element } = await render());
    element.querySelector<HTMLButtonElement>('.mobile-menu-toggle')!.click();
    fixture.detectChanges();
    expect(element.querySelector('#mobile-navigation .mobile-admin-link')).toBeNull();
  });

  it('adds Add to the top bar once unlocked', async () => {
    role.set('admin');
    unlocked.set(true);
    const { navLinks } = await render();
    const links = navLinks();

    expect(links.map((link) => link.textContent!.trim())).toEqual([
      'Animals',
      'Kinds',
      'Habitats',
      'Regions',
      'Quiz',
      'Extinct animals',
      'Random animal',
      'Favorites',
      'Add',
    ]);
    expect(links[5].getAttribute('href')).toBe('/extinct/');
    expect(links[8].tagName).toBe('BUTTON');
    expect(links[8].getAttribute('aria-haspopup')).toBe('menu');
    expect(links[8].getAttribute('aria-expanded')).toBe('false');
  });

  it('adds Add to the top bar for testers', async () => {
    role.set('tester');
    unlocked.set(true);
    const { navLinks } = await render();

    expect(navLinks().map((link) => link.textContent!.trim())).toContain('Add');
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

  it('does not render a language control', async () => {
    const { element } = await render();

    expect(element.querySelector('.language')).toBeNull();
    expect(element.querySelector('.lang-button, .lang-menu')).toBeNull();
  });

  it('shows the Commons link and collapsed licence disclosure after the main content', async () => {
    const { fixture, element } = await render();
    const imageLink = element.querySelector<HTMLAnchorElement>('.footer-images')!;
    const main = element.querySelector('main')!;
    const footer = element.querySelector('footer.site-footer')!;
    const disclosure = element.querySelector<HTMLDetailsElement>('.footer-licences')!;
    const credits = element.querySelector<HTMLElement>('.site-footer .site-credits')!;
    expect(imageLink.textContent?.trim()).toBe('Images from Wikimedia Commons');
    expect(imageLink.getAttribute('href')).toBe('https://commons.wikimedia.org');
    expect(imageLink.getAttribute('target')).toBe('_blank');
    expect(imageLink.getAttribute('rel')).toContain('noopener');
    expect(main.nextElementSibling).toBe(footer);
    expect(disclosure.open).toBe(false);
    expect(disclosure.querySelector('.footer-licences-label')?.textContent?.trim()).toBe(
      'Licences and credits',
    );
    expect(credits.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      `© ${new Date().getFullYear()} Animal Database. Photos may be cropped or resized; credits and licences are listed with each photo.`,
    );
    expect(element.querySelector('main .site-credits')).toBeNull();
  });

  it('shows the footer credits in order with safe source links', async () => {
    const { element } = await render();
    const paragraphs = Array.from(
      element.querySelectorAll<HTMLParagraphElement>('.footer-licences-panel .site-credits'),
    );
    const text = (paragraph: HTMLParagraphElement) =>
      paragraph.textContent?.replace(/\s+/g, ' ').trim();

    expect(paragraphs).toHaveLength(3);
    expect(text(paragraphs[0])).toBe(
      `© ${new Date().getFullYear()} Animal Database. Photos may be cropped or resized; credits and licences are listed with each photo.`,
    );
    expect(text(paragraphs[1])).toBe(
      'Data and photos from Wikipedia, Wikimedia Commons, iNaturalist, AnAge, FishBase and SeaLifeBase.',
    );
    expect(text(paragraphs[2])).toBe(
      'Conservation status: IUCN Red List of Threatened Species, www.iucnredlist.org',
    );
    const links = Array.from(paragraphs[1].querySelectorAll<HTMLAnchorElement>('a'));
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'https://www.wikipedia.org',
      'https://commons.wikimedia.org',
      'https://www.inaturalist.org',
      'https://genomics.senescence.info/species/',
      'https://www.fishbase.se',
      'https://www.sealifebase.se',
    ]);
    expect(links.every((link) => link.target === '_blank')).toBe(true);
    expect(links.every((link) => link.rel === 'noopener noreferrer')).toBe(true);
  });

  it.each([1440, 1024, 400])(
    'keeps the expanded footer credits under the left label pair at %i pixels',
    async (width) => {
      const previousWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
      try {
        const { fixture, element } = await render();
        const credits = element.querySelector<HTMLElement>('.footer-credits')!;
        const disclosure = credits.querySelector<HTMLDetailsElement>('.footer-licences')!;
        const summary = disclosure.querySelector<HTMLElement>('summary')!;
        const panel = disclosure.querySelector<HTMLElement>('.footer-licences-panel')!;
        const links = element.querySelector<HTMLElement>('.footer-links')!;

        expect(summary.querySelector('.footer-images')).not.toBeNull();
        expect(summary.querySelector('.footer-licences-label')?.textContent?.trim()).toBe(
          'Licences and credits',
        );
        expect(disclosure.open).toBe(false);
        summary.click();
        fixture.detectChanges();
        expect(disclosure.open).toBe(true);
        expect(panel.parentElement).toBe(disclosure);
        expect(credits.nextElementSibling).toBe(links);
      } finally {
        if (previousWidth) Object.defineProperty(window, 'innerWidth', previousWidth);
        else Reflect.deleteProperty(window, 'innerWidth');
      }
    },
  );

  it('loads the IUCN citation only on the first open and renders it as text', async () => {
    const citation =
      'IUCN 2026. IUCN Red List of Threatened Species. Version 2026-2 <www.iucnredlist.org>';
    getIucnCitation.mockReturnValue(of({ redListVersion: '2026-2', citation }));
    const { fixture, element } = await render();
    const disclosure = element.querySelector<HTMLDetailsElement>('.footer-licences')!;
    const citationLine = element.querySelector<HTMLElement>('.footer-citation')!;
    const toggle = (open: boolean) => {
      disclosure.open = open;
      disclosure.dispatchEvent(new Event('toggle'));
      fixture.detectChanges();
    };

    expect(getIucnCitation).not.toHaveBeenCalled();
    toggle(true);
    expect(getIucnCitation).toHaveBeenCalledTimes(1);
    expect(citationLine.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      `Conservation status: ${citation}`,
    );
    expect(citationLine.children).toHaveLength(0);
    toggle(false);
    toggle(true);
    expect(getIucnCitation).toHaveBeenCalledTimes(1);
  });

  it('keeps the static citation fallback when the citation is null', async () => {
    const { fixture, element } = await render();
    const disclosure = element.querySelector<HTMLDetailsElement>('.footer-licences')!;
    disclosure.open = true;
    disclosure.dispatchEvent(new Event('toggle'));
    fixture.detectChanges();

    expect(
      element.querySelector('.footer-citation')?.textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('Conservation status: IUCN Red List of Threatened Species, www.iucnredlist.org');
  });

  it('keeps the static citation fallback when the citation is only whitespace', async () => {
    getIucnCitation.mockReturnValue(of({ redListVersion: '2026-2', citation: '   ' }));
    const { fixture, element } = await render();
    const disclosure = element.querySelector<HTMLDetailsElement>('.footer-licences')!;
    disclosure.open = true;
    disclosure.dispatchEvent(new Event('toggle'));
    fixture.detectChanges();

    expect(
      element.querySelector('.footer-citation')?.textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('Conservation status: IUCN Red List of Threatened Species, www.iucnredlist.org');
  });

  it('keeps the static citation fallback when the citation request fails', async () => {
    getIucnCitation.mockReturnValue(throwError(() => new Error('offline')));
    const { fixture, element } = await render();
    const disclosure = element.querySelector<HTMLDetailsElement>('.footer-licences')!;
    disclosure.open = true;
    disclosure.dispatchEvent(new Event('toggle'));
    fixture.detectChanges();

    expect(
      element.querySelector('.footer-citation')?.textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('Conservation status: IUCN Red List of Threatened Species, www.iucnredlist.org');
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
});
