import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { signal } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { AnimalDetail } from './animal-detail';
import { AnimalService } from '../shared/animal.service';
import { Animal } from '../animal-model/animal.model';
import { AnimalImage } from '../animal-model/animal-image.model';
import { AdminKeyService } from '../admin/admin-key.service';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { BackToOriginService } from '../shared/back-to-origin.service';
import { en } from '../shared/i18n/en';
import { de } from '../shared/i18n/de';
import { fr } from '../shared/i18n/fr';
import { LanguageService } from '../shared/i18n/language.service';

const okapi = {
  id: 2,
  commonName: 'Okapi',
  scientificName: 'Okapia johnstoni',
  family: 'Giraffidae',
  taxonomicClass: 'mammal',
  isDomesticated: false,
  lengthMmMin: 1800,
  lengthMmMax: 2500,
  wingspanMmMin: null,
  wingspanMmMax: null,
  heightMmMin: 1400,
  heightMmMax: 1700,
  weightGramsMin: 200000,
  weightGramsMax: 350000,
  lifespanMonthsMin: 240,
  lifespanMonthsMax: 360,
  iucnStatus: 'endangered',
  iucnTaxonId: null,
  habitat: 'Dense rainforest',
  habitatTypes: ['forest'],
  rangeRegion: 'Congo',
  profile: 'A shy forest giraffe. Fun fact: It cleans its ears with its tongue.',
  thumbnailUrl: null,
  createdAt: '2026-10-08T10:00:00',
  updatedAt: '2026-10-08T10:00:00',
} as Animal;

const pictures = [
  {
    id: 1,
    animalId: 2,
    url: 'https://example.org/a.jpg',
    caption: null,
    attribution: 'Foto: Beispiel',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
  },
  {
    id: 2,
    animalId: 2,
    url: 'https://example.org/b.jpg',
    caption: null,
    attribution: null,
    sourcePageUrl: null,
  },
] as unknown as AnimalImage[];

describe('AnimalDetail translation', () => {
  beforeAll(() => {
    registerLocaleData(localeDe);
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.removeAttribute('open');
        this.dispatchEvent(new Event('close'));
      },
    });
  });

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
  });

  afterEach(() => {
    localStorage.clear();
  });

  async function render(
    options: { animal?: Animal; images?: AnimalImage[]; fail?: boolean; unlocked?: boolean } = {},
  ) {
    const service = {
      getById: vi.fn(() =>
        options.fail ? throwError(() => new Error('not found')) : of(options.animal ?? okapi),
      ),
      getImages: vi.fn(() => of(options.images ?? [])),
      delete: vi.fn(() => of(undefined)),
    };
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: service },
        {
          provide: AdminKeyService,
          useValue: {
            key: signal(options.unlocked ? 'key' : null),
            unlocked: signal(options.unlocked ?? false),
            role: signal(options.unlocked ? 'admin' : 'none'),
          },
        },
        { provide: AnimalCatalogService, useValue: { publicAnimals: vi.fn(() => of([])) } },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const text = (selector: string) => element.querySelector(selector)?.textContent?.trim() ?? '';
    const labels = () =>
      Array.from(element.querySelectorAll('dt')).map((dt) => dt.textContent!.trim());
    const openDetails = () => {
      element.querySelector<HTMLButtonElement>('.more')!.click();
      fixture.detectChanges();
    };
    return { fixture, element, text, labels, openDetails };
  }

  it('shows the English labels by default', async () => {
    const { labels, text } = await render();
    expect(labels()).toEqual([
      'IUCN status',
      'Body length',
      'Shoulder height',
      'Weight',
      'Lifespan',
      'Habitat types',
    ]);
    expect(text('.more')).toBe('More details');
    expect(text('.back')).toBe('Back to home');
  });

  it('shows the list label when the animals list is the saved origin', async () => {
    const { fixture, text } = await render();
    TestBed.inject(BackToOriginService).origin.set('/animals');
    fixture.detectChanges();

    expect(text('.back')).toBe('Back to list');
  });

  for (const { language, compare, share, source, favorite, saved, thumbnails } of [
    {
      language: 'en',
      compare: 'Compare',
      share: 'Share',
      source: 'Source',
      favorite: 'Favorite',
      saved: 'Saved',
      thumbnails: 'All photos',
    },
    {
      language: 'de',
      compare: 'Vergleichen',
      share: 'Teilen',
      source: 'Quelle',
      favorite: 'Favorit',
      saved: 'Gespeichert',
      thumbnails: 'Alle Bilder',
    },
    {
      language: 'fr',
      compare: 'Comparer',
      share: 'Partager',
      source: 'Source',
      favorite: 'Favori',
      saved: 'Enregistré',
      thumbnails: 'Toutes les photos',
    },
  ]) {
    it(`localizes the redesigned actions and thumbnail label in ${language}`, async () => {
      localStorage.setItem('language', language);
      const { fixture, element } = await render({
        animal: { ...okapi, sourceUrl: 'https://en.wikipedia.org/wiki/Okapi' },
        images: pictures,
      });
      const favoriteButton = element.querySelector<HTMLButtonElement>('.favorite-toggle')!;

      expect(element.querySelector('.compare-toggle')?.textContent).toContain(compare);
      expect(element.querySelector('.share-toggle')?.textContent).toContain(share);
      expect(element.querySelector('.source')?.textContent).toContain(source);
      expect(favoriteButton.textContent).toContain(favorite);
      expect(element.querySelector('.thumbnail-strip')?.getAttribute('aria-label')).toBe(
        thumbnails,
      );
      favoriteButton.click();
      fixture.detectChanges();
      expect(favoriteButton.textContent).toContain(saved);
    });
  }

  it('defines the similar-animals heading in every language', () => {
    expect(en['detail.similar']).toBe('Similar animals');
    expect(de['detail.similar']).toBe('Ähnliche Tiere');
    expect(fr['detail.similar']).toBe('Animaux similaires');
  });

  it('defines translated labels for every back destination', () => {
    expect(en['detail.back.home']).toBe('Back to home');
    expect(de['detail.back.home']).toBe('Zurück zur Startseite');
    expect(fr['detail.back.home']).toBe("Retour à l'accueil");
    expect(en['detail.back.theme']).toBe('Back to {name}');
    expect(de['detail.back.theme']).toBe('Zurück zur Sammlung „{name}“');
    expect(fr['detail.back.theme']).toBe('Retour à {name}');
    expect(en['detail.back.quiz']).toBe('Back to the quiz');
    expect(de['detail.back.quiz']).toBe('Zurück zum Quiz');
    expect(fr['detail.back.quiz']).toBe('Retour au quiz');
    expect(en['detail.back.compare']).toBe('Back to compare');
    expect(de['detail.back.compare']).toBe('Zurück zum Vergleich');
    expect(fr['detail.back.compare']).toBe('Retour à la comparaison');
    expect(en['detail.back.generic']).toBe('Back');
    expect(de['detail.back.generic']).toBe('Zurück');
    expect(fr['detail.back.generic']).toBe('Retour');
  });

  it('links the IUCN status to the taxon page with a localized accessible label', async () => {
    const { fixture, element } = await render({
      animal: { ...okapi, iucnTaxonId: 22697583 },
    });
    const link = element.querySelector('.facts .fact .status') as HTMLAnchorElement;
    expect(link.href).toBe('https://www.iucnredlist.org/species/22697583');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
    expect(link.getAttribute('aria-label')).toBe('IUCN Red List page');

    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    expect(link.getAttribute('aria-label')).toBe('IUCN-Rote-Liste-Seite');
  });

  it('shows not evaluated without a Red List link when there is no taxon ID', async () => {
    const { element } = await render({
      animal: { ...okapi, iucnStatus: 'not evaluated', iucnTaxonId: null },
    });
    const status = element.querySelector('.facts .fact .status')!;

    expect(status.textContent?.trim()).toBe('Not evaluated');
    expect(status.getAttribute('data-status')).toBe('not evaluated');
    expect(status.closest('a')).toBeNull();
  });

  it('shows the German labels when German is stored', async () => {
    localStorage.setItem('language', 'de');
    const { labels, text } = await render();
    expect(labels()).toEqual([
      'IUCN-Status',
      'Körperlänge',
      'Schulterhöhe',
      'Gewicht',
      'Lebensdauer',
      'Lebensraumtypen',
    ]);
    expect(text('.more')).toBe('Mehr Details');
    expect(text('.back')).toBe('Zur\u00fcck zur Startseite');
  });

  it('translates the extra details', async () => {
    localStorage.setItem('language', 'de');
    const { labels, text, element, openDetails } = await render({
      animal: { ...okapi, updatedAt: '2026-10-20T10:00:00' } as Animal,
    });
    openDetails();
    expect(text('.more')).toBe('Weniger Details');
    expect(labels()).toEqual(
      expect.arrayContaining([
        'Familie',
        'Klasse',
        'Typ',
        'Lebensraum',
        'Verbreitung',
        'Zuletzt aktualisiert',
      ]),
    );
    const values = Array.from(element.querySelectorAll('.extra dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('Wildtier');
  });

  it('translates the domesticated type', async () => {
    localStorage.setItem('language', 'de');
    const { element, openDetails } = await render({
      animal: { ...okapi, isDomesticated: true } as Animal,
    });
    openDetails();
    const values = Array.from(element.querySelectorAll('.extra dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('Haustier');
  });

  for (const { language, label, value } of [
    { language: 'en', label: 'Wingspan', value: '2.25–2.87 m' },
    { language: 'de', label: 'Spannweite', value: '2,25–2,87 m' },
    { language: 'fr', label: 'Envergure', value: '2,25–2,87 m' },
  ]) {
    it(`shows the wingspan fact in ${language} when present`, async () => {
      localStorage.setItem('language', language);
      const { element, openDetails } = await render({
        animal: { ...okapi, wingspanMmMin: 2250, wingspanMmMax: 2870 },
      });
      openDetails();
      const facts = Array.from(element.querySelectorAll('.facts .fact')).filter(
        (fact) => fact.querySelector('dt')?.textContent?.trim() === label,
      );
      expect(facts).toHaveLength(1);
      expect(facts[0].querySelector('dd')?.textContent?.trim()).toBe(value);
    });

    it(`hides the wingspan fact in ${language} when absent`, async () => {
      localStorage.setItem('language', language);
      const { element, openDetails } = await render();
      openDetails();
      const labels = Array.from(element.querySelectorAll('.facts dt')).map((dt) =>
        dt.textContent?.trim(),
      );
      expect(labels.length).toBeGreaterThan(0);
      expect(labels).not.toContain('Wingspan');
      expect(labels).not.toContain('Spannweite');
      expect(labels).not.toContain('Envergure');
    });
  }

  for (const { language, label, value } of [
    { language: 'en', label: 'Leg span', value: 'up to 30 cm' },
    { language: 'de', label: 'Beinspannweite', value: 'bis zu 30 cm' },
    { language: 'fr', label: 'Envergure des pattes', value: 'jusqu’à 30 cm' },
  ]) {
    it(`shows the leg span fact in ${language} when present`, async () => {
      localStorage.setItem('language', language);
      const { element, openDetails } = await render({
        animal: {
          ...okapi,
          taxonomicClass: 'invertebrate',
          legSpanMmMin: null,
          legSpanMmMax: 300,
        },
      });
      openDetails();
      const fact = Array.from(element.querySelectorAll('.facts .fact')).find(
        (item) => item.querySelector('dt')?.textContent?.trim() === label,
      );

      expect(fact?.querySelector('dd')?.textContent?.trim()).toBe(value);
    });
  }

  it('hides an empty lifespan for visitors instead of translating unknown', async () => {
    localStorage.setItem('language', 'de');
    const { element } = await render({
      animal: { ...okapi, lifespanMonthsMin: null, lifespanMonthsMax: null },
    });
    const labels = Array.from(element.querySelectorAll('.stats-grid dt')).map((dt) =>
      dt.textContent!.trim(),
    );
    const stats = element.querySelector('.stats-grid')?.textContent ?? '';

    expect(labels).not.toContain('Lebensdauer');
    expect(stats).not.toContain('Unknown');
    expect(stats).not.toContain('Unbekannt');
    expect(stats).not.toContain('Inconnu');
  });

  for (const { language, label } of [
    { language: 'de', label: 'Körperlänge' },
    { language: 'fr', label: 'Longueur du corps' },
  ]) {
    it(`keeps the key-holder empty label in English in ${language}`, async () => {
      localStorage.setItem('language', language);
      const { element } = await render({
        animal: { ...okapi, lengthMmMin: null, lengthMmMax: null },
        unlocked: true,
      });
      const fact = Array.from(element.querySelectorAll('.stats-grid .fact')).find(
        (item) => item.querySelector('dt')?.textContent?.trim() === label,
      );

      expect(fact?.classList.contains('is-empty')).toBe(true);
      expect(fact?.querySelector('dd')?.textContent?.trim()).toBe('Not filled in');
    });
  }

  it('translates the gallery region, controls and position label', async () => {
    localStorage.setItem('language', 'de');
    const { text, element } = await render({ images: pictures });
    expect(element.querySelector('.hero')!.getAttribute('aria-label')).toBe('Bilder');
    expect(element.querySelector('.gallery-arrow.previous')!.getAttribute('aria-label')).toBe(
      'Vorheriges Bild',
    );
    expect(element.querySelector('.gallery-arrow.next')!.getAttribute('aria-label')).toBe(
      'Nächstes Bild',
    );
    expect(element.querySelector('.gallery-counter')!.textContent!.trim()).toBe('1 / 2');
    expect(element.querySelector('.gallery-counter')!.getAttribute('aria-label')).toBe(
      'Bild 1 von 2',
    );
    expect(element.querySelector('.image-credit')?.textContent).toContain('Bildnachweis');
  });

  it('translates the no images text', async () => {
    localStorage.setItem('language', 'de');
    const { text } = await render();
    expect(text('.no-images')).toBe('Noch keine Bilder hochgeladen.');
  });

  it('translates the not found state', async () => {
    localStorage.setItem('language', 'de');
    const { text } = await render({ fail: true });
    expect(text('.state-message')).toBe('Tier nicht gefunden.');
    expect(text('.back')).toBe('Zur\u00fcck zur Startseite');
  });

  it('updates the labels when the language is switched', async () => {
    const { fixture, labels, text } = await render();
    expect(labels()[3]).toBe('Weight');
    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    expect(labels()[3]).toBe('Gewicht');
    expect(text('.more')).toBe('Mehr Details');
  });

  it('translates the status, habitat type and class values', async () => {
    localStorage.setItem('language', 'de');
    const { element, text, openDetails } = await render();
    expect(text('.status')).toBe('Stark gef\u00e4hrdet');
    expect(element.querySelector('.status')!.getAttribute('data-status')).toBe('endangered');
    expect(text('.habitat-chip')).toBe('Wald');
    openDetails();
    const values = Array.from(element.querySelectorAll('.facts dd, .extra dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('S\u00e4ugetier');
  });

  it('renders translated habitat types in stored order', async () => {
    localStorage.setItem('language', 'de');
    const { element } = await render({
      animal: { ...okapi, habitatTypes: ['ocean', 'freshwater'] },
    });
    const habitatFact = Array.from(element.querySelectorAll('.facts .fact')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Lebensraumtypen',
    );
    expect(habitatFact?.querySelector('dd')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Ozean, Süßwasser',
    );
  });

  it('shows the English values by default', async () => {
    const { text, element, openDetails } = await render();
    expect(text('.status')).toBe('Endangered');
    expect(text('.habitat-chip')).toBe('Forest');
    openDetails();
    const values = Array.from(element.querySelectorAll('.extra dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('Mammal');
  });

  it('formats the last updated date in the chosen language', async () => {
    const updated = { ...okapi, updatedAt: '2026-10-20T10:00:00' } as Animal;
    const { fixture, element, openDetails } = await render({ animal: updated });
    openDetails();
    const date = () => element.querySelector('.extra .fact:last-child dd')!.textContent!.trim();
    expect(date()).toBe('October 20, 2026');
    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    expect(date()).toBe('20. Oktober 2026');
  });

  it('translates the weight and lifespan ranges', async () => {
    localStorage.setItem('language', 'de');
    const { element } = await render({
      animal: {
        ...okapi,
        weightGramsMin: null,
        weightGramsMax: 1500,
        lifespanMonthsMin: null,
        lifespanMonthsMax: 360,
      },
    });
    const values = Array.from(element.querySelectorAll('.facts dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('bis zu 1,5 kg');
    expect(values).toContain('bis zu 30 Jahre');
  });

  it('displays a 25-month lifespan in months', async () => {
    const { element } = await render({
      animal: { ...okapi, lifespanMonthsMin: 25, lifespanMonthsMax: 25 },
    });
    const values = Array.from(element.querySelectorAll('.facts dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('25 months');
  });

  it('uses the singular month and at least in German', async () => {
    localStorage.setItem('language', 'de');
    const { element } = await render({
      animal: {
        ...okapi,
        weightGramsMin: 2000,
        weightGramsMax: null,
        lifespanMonthsMin: 1,
        lifespanMonthsMax: 1,
      },
    });
    const values = Array.from(element.querySelectorAll('.facts dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('mindestens 2 kg');
    expect(values).toContain('1 Monat');
  });

  it('uses German decimals in the size ranges', async () => {
    localStorage.setItem('language', 'de');
    const { element, openDetails } = await render({
      animal: { ...okapi, lengthMmMin: 5, lengthMmMax: 15 },
    });
    openDetails();
    const values = Array.from(element.querySelectorAll('.facts dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('0,5\u20131,5 cm');
    expect(values).toContain('1,4\u20131,7 m');
  });

  it('formats small canonical measurements and translates month ranges', async () => {
    const { fixture, element, openDetails } = await render({
      animal: {
        ...okapi,
        lengthMmMin: 1.25,
        lengthMmMax: 2.5,
        heightMmMin: null,
        heightMmMax: 25,
        weightGramsMin: 0.5,
        weightGramsMax: 1.25,
        lifespanMonthsMin: null,
        lifespanMonthsMax: 1,
      },
    });
    openDetails();
    const values = () =>
      Array.from(element.querySelectorAll('.facts dd')).map((dd) => dd.textContent!.trim());
    expect(values()).toEqual(
      expect.arrayContaining(['1.25–2.5 mm', 'up to 2.5 cm', '0.5–1.25 g', 'up to 1 month']),
    );

    TestBed.inject(LanguageService).setLanguage('fr');
    fixture.detectChanges();
    expect(values()).toEqual(
      expect.arrayContaining(['1,25–2,5 mm', 'jusqu’à 2,5 cm', '0,5–1,25 g', 'jusqu’à 1 mois']),
    );
  });

  it('displays zero and fractional years without rounding them away', async () => {
    localStorage.setItem('language', 'de');
    const { element } = await render({
      animal: {
        ...okapi,
        weightGramsMin: 0,
        weightGramsMax: 0,
        lifespanMonthsMin: 30,
        lifespanMonthsMax: 30,
      },
    });
    const values = Array.from(element.querySelectorAll('.facts dd')).map((dd) =>
      dd.textContent!.trim(),
    );
    expect(values).toContain('0 g');
    expect(values).toContain('2,5 Jahre');
  });

  it('hides all empty measurements from visitors without an Unknown fallback', async () => {
    const { element, openDetails } = await render({
      animal: {
        ...okapi,
        lengthMmMin: null,
        lengthMmMax: null,
        heightMmMin: null,
        heightMmMax: null,
        weightGramsMin: null,
        weightGramsMax: null,
        lifespanMonthsMin: null,
        lifespanMonthsMax: null,
      },
    });
    openDetails();
    const labels = Array.from(element.querySelectorAll('dt')).map((dt) => dt.textContent!.trim());
    expect(labels).not.toContain('Weight');
    expect(labels).not.toContain('Body length');
    expect(labels).not.toContain('Shoulder height');
    expect(labels).not.toContain('Lifespan');
    expect(element.querySelector('.stats-grid')!.textContent).not.toContain('Unknown');
  });

  it('puts the label before the value in every fact', async () => {
    const { element, openDetails } = await render();
    openDetails();
    const facts = Array.from(element.querySelectorAll('.fact'));
    expect(facts.length).toBeGreaterThan(6);
    for (const fact of facts) {
      expect(fact.firstElementChild!.tagName).toBe('DT');
      expect(fact.lastElementChild!.tagName).toBe('DD');
    }
  });

  it('shows the class label before the class value', async () => {
    const { element, openDetails } = await render();
    openDetails();
    const classFact = Array.from(element.querySelectorAll('.extra .fact')).find(
      (fact) => fact.querySelector('dt')?.textContent?.trim() === 'Class',
    )!;
    expect(classFact.firstElementChild!.textContent!.trim()).toBe('Class');
    expect(classFact.lastElementChild!.textContent!.trim()).toBe('Mammal');
  });

  it('updates the ranges when the language is switched', async () => {
    const { fixture, element } = await render({
      animal: { ...okapi, weightGramsMin: null, weightGramsMax: 1500 },
    });
    const values = () =>
      Array.from(element.querySelectorAll('.facts dd')).map((dd) => dd.textContent!.trim());
    expect(values()).toContain('up to 1.5 kg');
    expect(values()).toContain('20\u201330 years');
    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    expect(values()).toContain('bis zu 1,5 kg');
    expect(values()).toContain('20\u201330 Jahre');
  });

  it('uses German labels in the lightbox', async () => {
    localStorage.setItem('language', 'de');
    const { fixture, element } = await render({ images: pictures });
    element.querySelector<HTMLButtonElement>('.hero-image-button')!.click();
    fixture.detectChanges();

    const dialog = element.querySelector<HTMLDialogElement>('.lightbox')!;
    expect(dialog.getAttribute('aria-label')).toBe('Foto anzeigen');
    expect(
      element.querySelector<HTMLButtonElement>('.hero-image-button')?.getAttribute('aria-label'),
    ).toBe('Foto vergrößern');
    expect(
      element.querySelector<HTMLButtonElement>('.lightbox-close')?.getAttribute('aria-label'),
    ).toBe('Schließen');
    expect(
      element
        .querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Vergrößern"]')
        ?.getAttribute('aria-label'),
    ).toBe('Vergrößern');
    expect(
      element
        .querySelector<HTMLButtonElement>('.lightbox-zoom[aria-label="Verkleinern"]')
        ?.getAttribute('aria-label'),
    ).toBe('Verkleinern');
    expect(
      element.querySelector<HTMLButtonElement>('.lightbox-zoom-reset')?.getAttribute('aria-label'),
    ).toBe('Zoom zurücksetzen');
  });
});
