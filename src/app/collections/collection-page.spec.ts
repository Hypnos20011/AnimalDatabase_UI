import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { LanguageService } from '../shared/i18n/language.service';
import { CollectionPage } from './collection-page';

function animal(id: number, patch: Partial<Animal> = {}): Animal {
  return {
    id,
    commonName: `Animal ${id}`,
    scientificName: null,
    lengthMmMin: null,
    lengthMmMax: null,
    wingspanMmMin: null,
    wingspanMmMax: null,
    legSpanMmMin: null,
    legSpanMmMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    iucnStatus: null,
    thumbnailUrl: null,
    status: 'approved',
    ...patch,
  } as unknown as Animal;
}

const animals = [
  animal(1, {
    commonName: 'Tiny frog',
    scientificName: 'Frogus minimus',
    lengthMmMax: 100,
    lifespanMonthsMax: 360,
    iucnStatus: 'endangered',
    thumbnailUrl: 'https://example.test/tiny-frog.jpg',
  }),
  animal(2, {
    commonName: 'Pocket bird',
    lengthMmMin: 150,
    lifespanMonthsMin: 600,
    iucnStatus: 'critically endangered',
  }),
  animal(3, {
    commonName: 'Long animal',
    lengthMmMax: 151,
    lifespanMonthsMax: 359,
    iucnStatus: 'vulnerable',
  }),
  animal(4, {
    commonName: 'Ordinary animal',
    lengthMmMax: 200,
    legSpanMmMax: 100,
    lifespanMonthsMax: 240,
    iucnStatus: 'least concern',
  }),
  animal(5, {
    commonName: 'Privet hawk moth',
    wingspanMmMin: 90,
    wingspanMmMax: 120,
  }),
];

describe('CollectionPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    TestBed.inject(LanguageService).setLanguage('en');
  });

  async function mount(
    theme: string,
    publicAnimals: (language: string) => Observable<Animal[]> = () => of(animals),
  ) {
    const catalog = { publicAnimals: vi.fn(publicAnimals) };
    TestBed.configureTestingModule({
      imports: [CollectionPage],
      providers: [provideRouter([]), { provide: AnimalCatalogService, useValue: catalog }],
    });
    const fixture = TestBed.createComponent(CollectionPage);
    fixture.componentRef.setInput('theme', theme);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement, catalog };
  }

  it('renders the tiny collection in order with ranks, stats, images and fallback links', async () => {
    const { fixture, element } = await mount('tiny');
    const rows = Array.from(element.querySelectorAll<HTMLAnchorElement>('.collection-row'));

    expect(element.querySelector('h1')?.textContent).toBe('Tiny ones');
    expect(element.querySelector('.collection-header p')?.textContent).toContain('15 cm or less');
    expect(element.querySelector('.collection-count')?.textContent).toBe('2 animals');
    const measureSwitch = element.querySelector<HTMLElement>('.collection-measure-switch');
    expect(measureSwitch?.getAttribute('role')).toBe('radiogroup');
    expect(measureSwitch?.getAttribute('aria-label')).toBe('Measure');
    const measureButtons = Array.from(measureSwitch!.querySelectorAll<HTMLButtonElement>('button'));
    expect(measureButtons.map((button) => button.textContent?.trim())).toEqual([
      'Body length',
      'Wingspan',
      'Leg span',
    ]);
    expect(measureButtons.map((button) => button.getAttribute('role'))).toEqual([
      'radio',
      'radio',
      'radio',
    ]);
    expect(measureButtons.map((button) => button.getAttribute('aria-checked'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    expect(measureButtons.map((button) => button.tabIndex)).toEqual([0, -1, -1]);
    expect(rows.map((row) => row.querySelector('.collection-name')?.textContent)).toEqual([
      'Tiny frog',
      'Pocket bird',
    ]);
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(['/animals/1', '/animals/2']);
    expect(rows.map((row) => row.querySelector('.collection-rank')?.textContent)).toEqual([
      '1',
      '2',
    ]);
    expect(rows[0].querySelector('.collection-scientific')?.textContent).toBe('Frogus minimus');
    expect(rows[0].querySelector('.collection-stat')?.textContent).toBe('Up to 10 cm');
    expect(rows[0].querySelector('img')?.getAttribute('alt')).toBe('');
    expect(rows[0].querySelector('img')?.getAttribute('loading')).toBe('lazy');
    expect(rows[1].querySelector('.collection-placeholder')).not.toBeNull();
    expect(element.querySelector('.collection-links a[href="/"]')?.textContent).toContain(
      'Back to home',
    );
    expect(element.querySelector('.collection-links a[href="/animals"]')?.textContent).toContain(
      'Browse all 5 animals',
    );

    rows[0].querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(rows[0].querySelector('.collection-placeholder')).not.toBeNull();
  });

  it('switches the tiny collection to wingspan and falls back for invalid measures', async () => {
    const { fixture, element } = await mount('tiny');
    const intro = () => element.querySelector('.collection-header p')?.textContent;
    const selectedMeasure = () =>
      element.querySelector('.collection-measure-switch [aria-checked="true"]')?.textContent;

    fixture.componentRef.setInput('measure', 'wingspan');
    fixture.detectChanges();

    expect(intro()).toContain('wingspan of 15 cm or less');
    expect(element.querySelector('.collection-count')?.textContent).toBe('1 animal');
    expect(element.querySelectorAll('.collection-row')).toHaveLength(1);
    expect(element.querySelector('.collection-name')?.textContent).toBe('Privet hawk moth');
    expect(element.querySelector('.collection-rank')?.textContent).toBe('1');
    expect(element.querySelector('.collection-stat')?.textContent).toBe('Wingspan up to 12 cm');
    expect(selectedMeasure()).toContain('Wingspan');

    fixture.componentRef.setInput('measure', 'foo');
    fixture.detectChanges();

    expect(element.querySelector('.collection-count')?.textContent).toBe('2 animals');
    expect(element.querySelectorAll('.collection-row')).toHaveLength(2);
    expect(intro()).toContain('body length of 15 cm or less');
    expect(selectedMeasure()).toContain('Body length');
  });

  it('switches the tiny collection to leg span and formats its metric', async () => {
    const { fixture, element } = await mount('tiny');
    fixture.componentRef.setInput('measure', 'legspan');
    fixture.detectChanges();

    expect(element.querySelector('.collection-header p')?.textContent).toContain(
      'leg span of 15 cm or less',
    );
    expect(element.querySelector('.collection-count')?.textContent).toBe('1 animal');
    expect(element.querySelectorAll('.collection-row')).toHaveLength(1);
    expect(element.querySelector('.collection-name')?.textContent).toBe('Ordinary animal');
    expect(element.querySelector('.collection-stat')?.textContent).toBe('Leg span up to 10 cm');
    expect(
      element.querySelector('.collection-measure-switch [aria-checked="true"]')?.textContent,
    ).toContain('Leg span');
  });

  it('shows the measure switch only on the tiny collection', async () => {
    const { fixture, element } = await mount('tiny');

    expect(element.querySelector('.collection-measure-switch')).not.toBeNull();

    fixture.componentRef.setInput('theme', 'at-risk');
    fixture.detectChanges();
    expect(element.querySelector('.collection-measure-switch')).toBeNull();

    fixture.componentRef.setInput('theme', 'longest');
    fixture.detectChanges();
    expect(element.querySelector('.collection-measure-switch')).toBeNull();
  });

  it('updates the measure labels and intro when the language changes', async () => {
    const { fixture, element } = await mount('tiny');
    const i18n = TestBed.inject(LanguageService);
    const measureSwitch = element.querySelector('.collection-measure-switch')!;
    const intro = element.querySelector('.collection-header p')!;
    fixture.componentRef.setInput('measure', 'wingspan');

    i18n.setLanguage('de');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(measureSwitch.getAttribute('aria-label')).toBe('Maß');
    expect(measureSwitch.textContent).toContain('Spannweite');
    expect(intro.textContent).toContain('Spannweite von höchstens 15 cm');

    fixture.componentRef.setInput('measure', 'legspan');
    fixture.detectChanges();
    expect(measureSwitch.textContent).toContain('Beinspannweite');
    expect(intro.textContent).toContain('Beinspannweite von höchstens 15 cm');
    expect(element.querySelector('.collection-stat')?.textContent).toBe(
      'Beinspannweite bis zu 10 cm',
    );

    fixture.componentRef.setInput('measure', 'wingspan');
    fixture.detectChanges();
    i18n.setLanguage('fr');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(measureSwitch.getAttribute('aria-label')).toBe('Mesure');
    expect(measureSwitch.textContent).toContain('Envergure');
    expect(intro.textContent).toContain('envergure ne dépasse pas 15 cm');

    fixture.componentRef.setInput('measure', 'legspan');
    fixture.detectChanges();
    expect(measureSwitch.textContent).toContain('Envergure des pattes');
    expect(intro.textContent).toContain('envergure des pattes ne dépasse pas 15 cm');
    expect(element.querySelector('.collection-stat')?.textContent).toBe(
      'Envergure des pattes jusqu’à 10 cm',
    );
  });

  it('shows only at-risk statuses with their status colours and no rank numbers', async () => {
    const riskAnimals = [
      animal(1, { commonName: 'Endangered', iucnStatus: 'endangered' }),
      animal(2, { commonName: 'Critical', iucnStatus: 'critically endangered' }),
      animal(3, { commonName: 'Wild extinct', iucnStatus: 'extinct in the wild' }),
      animal(4, { commonName: 'Vulnerable', iucnStatus: 'vulnerable' }),
      animal(5, { commonName: 'Pending', iucnStatus: 'endangered', status: 'pending' }),
    ];
    const { element } = await mount('at-risk', () => of(riskAnimals));
    const rows = Array.from(element.querySelectorAll<HTMLElement>('.collection-row'));

    expect(rows.map((row) => row.querySelector('.collection-name')?.textContent)).toEqual([
      'Wild extinct',
      'Critical',
      'Endangered',
    ]);
    expect(rows.every((row) => row.querySelector('.collection-rank') === null)).toBe(true);
    expect(rows[2].querySelector('.collection-stat')?.getAttribute('data-status')).toBe(
      'endangered',
    );
    expect(rows[2].querySelector('.collection-stat')?.classList.contains('status')).toBe(true);
    expect(rows[2].querySelector('.collection-stat')?.textContent).toBe('Endangered');
  });

  it('sorts longest-lived animals and localizes the page title and metrics when language changes', async () => {
    const { fixture, element, catalog } = await mount('tiny');
    const i18n = TestBed.inject(LanguageService);
    const title = TestBed.inject(Title);

    expect(title.getTitle()).toBe('Tiny ones · Unusual Animals');
    i18n.setLanguage('de');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(catalog.publicAnimals).toHaveBeenCalledWith('de');
    expect(element.querySelector('h1')?.textContent).toBe('Winzlinge');
    expect(element.querySelector('.collection-stat')?.textContent).toBe('Bis zu 10 cm');
    expect(title.getTitle()).toBe('Winzlinge · Ungewöhnliche Tiere');

    fixture.componentRef.setInput('theme', 'longest');
    fixture.detectChanges();
    expect(title.getTitle()).toBe('Am längsten lebend · Ungewöhnliche Tiere');
    expect(
      Array.from(element.querySelectorAll('.collection-name')).map((name) => name.textContent),
    ).toEqual(['Pocket bird', 'Tiny frog']);
    expect(element.querySelector('.collection-stat')?.textContent).toBe('Bis zu 50 Jahre');

    fixture.componentRef.setInput('theme', 'at-risk');
    fixture.detectChanges();
    expect(element.querySelector('.collection-stat')?.textContent).toBe(
      i18n.tValue('iucn', 'critically endangered'),
    );
  });

  it('shows loading and empty states with both navigation links', async () => {
    const response = new Subject<Animal[]>();
    const catalog = { publicAnimals: vi.fn(() => response.asObservable()) };
    TestBed.configureTestingModule({
      imports: [CollectionPage],
      providers: [provideRouter([]), { provide: AnimalCatalogService, useValue: catalog }],
    });
    const fixture = TestBed.createComponent(CollectionPage);
    fixture.componentRef.setInput('theme', 'tiny');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[aria-busy="true"]')?.textContent).toContain('Loading');

    response.next([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(element.querySelector('.collection-empty')?.textContent).toContain('No animals match');
    expect(element.querySelectorAll('.collection-links a')).toHaveLength(2);
  });

  it('shows an error and retries the catalog request', async () => {
    const requests = [throwError(() => new Error('offline')), of(animals)];
    const { fixture, element, catalog } = await mount('tiny', () => requests.shift()!);

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not load the animals.',
    );
    element.querySelector<HTMLButtonElement>('.collection-state button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(catalog.publicAnimals).toHaveBeenCalledTimes(2);
    expect(element.querySelector('.collection-row')).not.toBeNull();
  });
});
