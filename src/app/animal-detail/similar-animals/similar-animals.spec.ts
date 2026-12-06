import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Animal } from '../../animal-model/animal.model';
import { AnimalCatalogService } from '../../shared/animal-catalog.service';
import { LanguageService } from '../../shared/i18n/language.service';
import { SimilarAnimals } from './similar-animals';

const animal = (id: number, commonName: string, values: Partial<Animal> = {}): Animal =>
  ({
    id,
    commonName,
    scientificName: null,
    taxonomicClass: 'mammal',
    family: null,
    habitatTypes: [],
    thumbnailUrl: null,
    profile: null,
    status: 'approved',
    ...values,
  }) as Animal;

describe('SimilarAnimals', () => {
  beforeEach(() => localStorage.clear());
  async function setup(publicAnimals: ReturnType<typeof vi.fn> = vi.fn(() => of([]))): Promise<{
    fixture: ComponentFixture<SimilarAnimals>;
    element: HTMLElement;
    publicAnimals: typeof publicAnimals;
  }> {
    TestBed.configureTestingModule({
      imports: [SimilarAnimals],
      providers: [
        provideRouter([]),
        { provide: AnimalCatalogService, useValue: { publicAnimals } },
      ],
    });
    TestBed.inject(LanguageService).setLanguage('en');
    const fixture = TestBed.createComponent(SimilarAnimals);
    fixture.componentRef.setInput('animal', animal(1, 'Current'));
    fixture.componentRef.setInput('language', 'en');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement, publicAnimals };
  }

  it('hides the section when no candidates are found', async () => {
    const { element } = await setup(vi.fn(() => of([])));
    expect(element.querySelector('section.similar-animals')).toBeNull();
  });

  it('hides the section when the catalog request fails', async () => {
    const { element } = await setup(vi.fn(() => throwError(() => new Error('offline'))));
    expect(element.querySelector('section.similar-animals')).toBeNull();
  });

  it('renders matching cards and refreshes when animal or language changes', async () => {
    const candidate = animal(2, 'Forest mammal', {
      habitatTypes: ['forest'],
      profile: 'A notable animal. Fun fact: It glows.',
    });
    const publicAnimals = vi.fn(() => of([candidate]));
    const { fixture, element } = await setup(publicAnimals);
    const component = fixture.componentInstance;

    expect(publicAnimals).toHaveBeenCalledWith('en');
    expect(element.querySelector('h3')?.textContent).toContain('Similar animals');
    expect(element.querySelector('.animal-card')?.textContent).toContain('It glows.');
    expect(element.querySelector('.animal-card')?.getAttribute('href')).toBe('/animals/2');
    expect(element.querySelector('.card-row')?.hasAttribute('appHorizontalWheel')).toBe(true);

    fixture.componentRef.setInput('animal', animal(3, 'Another current'));
    fixture.componentRef.setInput('language', 'de');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.animal().id).toBe(3);
    expect(publicAnimals).toHaveBeenCalledWith('de');
    expect(publicAnimals).toHaveBeenCalledTimes(2);
  });

  it('shows desktop scroll controls only when the row overflows and disables them at its ends', async () => {
    const candidate = animal(2, 'Forest mammal', { habitatTypes: ['forest'] });
    const { fixture, element } = await setup(vi.fn(() => of([candidate])));
    const row = element.querySelector<HTMLElement>('.card-row')!;
    const scrollBy = vi.fn();
    Object.defineProperties(row, {
      clientWidth: { configurable: true, value: 400 },
      scrollWidth: { configurable: true, value: 700 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
      scrollBy: { configurable: true, value: scrollBy },
    });

    row.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    const previous = element.querySelector<HTMLButtonElement>(
      '.similar-scroll[aria-label="Previous animals"]',
    )!;
    const next = element.querySelector<HTMLButtonElement>(
      '.similar-scroll[aria-label="Next animals"]',
    )!;
    expect(previous.disabled).toBe(true);
    expect(next.disabled).toBe(false);
    expect(element.querySelector('.card-row')?.classList.contains('card-row--carousel')).toBe(true);

    const descriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true }) as MediaQueryList,
    });
    next.click();
    expect(scrollBy).toHaveBeenCalledWith({ left: 320, behavior: 'auto' });
    if (descriptor) Object.defineProperty(window, 'matchMedia', descriptor);
    else Reflect.deleteProperty(window, 'matchMedia');

    row.scrollLeft = 300;
    row.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(previous.disabled).toBe(false);
    expect(next.disabled).toBe(true);

    Object.defineProperty(row, 'scrollWidth', { configurable: true, value: 400 });
    row.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(element.querySelector('.similar-controls')).toBeNull();
  });

  it('supports ArrowLeft and ArrowRight on the row and uses localized control labels', async () => {
    const candidate = animal(2, 'Forest mammal', { habitatTypes: ['forest'] });
    const { fixture, element } = await setup(vi.fn(() => of([candidate])));
    const row = element.querySelector<HTMLElement>('.card-row')!;
    const scrollBy = vi.fn();
    Object.defineProperties(row, {
      clientWidth: { configurable: true, value: 500 },
      scrollBy: { configurable: true, value: scrollBy },
    });

    const right = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    });
    row.dispatchEvent(right);
    expect(right.defaultPrevented).toBe(true);
    expect(scrollBy).toHaveBeenCalledWith({ left: 400, behavior: 'smooth' });
    const left = new KeyboardEvent('keydown', {
      key: 'ArrowLeft',
      bubbles: true,
      cancelable: true,
    });
    row.dispatchEvent(left);
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -400, behavior: 'smooth' });

    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    Object.defineProperty(row, 'scrollWidth', { configurable: true, value: 900 });
    row.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(element.querySelector('.similar-scroll[aria-label="Vorherige Tiere"]')).not.toBeNull();
    expect(element.querySelector('.similar-scroll[aria-label="Nächste Tiere"]')).not.toBeNull();
    TestBed.inject(LanguageService).setLanguage('fr');
    fixture.detectChanges();
    expect(
      element.querySelector('.similar-scroll[aria-label="Animaux précédents"]'),
    ).not.toBeNull();
    expect(element.querySelector('.similar-scroll[aria-label="Animaux suivants"]')).not.toBeNull();
  });
});
