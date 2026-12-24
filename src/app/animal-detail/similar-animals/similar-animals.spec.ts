import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { Animal } from '../../animal-model/animal.model';
import { AnimalCatalogService } from '../../shared/animal-catalog.service';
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
    const fixture = TestBed.createComponent(SimilarAnimals);
    fixture.componentRef.setInput('animal', animal(1, 'Current'));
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

  it('renders matching cards and refreshes when the animal changes', async () => {
    const candidate = animal(2, 'Forest mammal', {
      habitatTypes: ['forest'],
      profile: 'A notable animal. Fun fact: It glows.',
    });
    const publicAnimals = vi.fn(() => of([candidate]));
    const { fixture, element } = await setup(publicAnimals);
    const component = fixture.componentInstance;

    expect(publicAnimals).toHaveBeenCalledWith();
    expect(element.querySelector('h3')?.textContent).toContain('Similar animals');
    expect(element.querySelector('.animal-card')?.textContent).toContain('It glows.');
    expect(element.querySelector('.animal-card')?.getAttribute('href')).toBe('/animals/2');
    expect(element.querySelector('.card-row')?.hasAttribute('appHorizontalWheel')).toBe(true);

    fixture.componentRef.setInput('animal', animal(3, 'Another current'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.animal().id).toBe(3);
    expect(publicAnimals).toHaveBeenCalledWith();
    expect(publicAnimals).toHaveBeenCalledTimes(2);
  });

  it('ignores a stale catalog after the animal changes', async () => {
    const catalogs: Subject<Animal[]>[] = [];
    const publicAnimals = vi.fn(() => {
      const subject = new Subject<Animal[]>();
      catalogs.push(subject);
      return subject;
    });
    TestBed.configureTestingModule({
      imports: [SimilarAnimals],
      providers: [
        provideRouter([]),
        { provide: AnimalCatalogService, useValue: { publicAnimals } },
      ],
    });
    const fixture = TestBed.createComponent(SimilarAnimals);
    fixture.componentRef.setInput(
      'animal',
      animal(1, 'Current', { taxonomicClass: 'mammal', habitatTypes: ['forest'] }),
    );
    fixture.detectChanges();

    fixture.componentRef.setInput(
      'animal',
      animal(3, 'Another current', { taxonomicClass: 'bird', habitatTypes: ['ocean'] }),
    );
    fixture.detectChanges();

    expect(catalogs).toHaveLength(2);
    catalogs[0].next([animal(2, 'Forest mammal', { habitatTypes: ['forest'] })]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Forest mammal');

    catalogs[1].next([
      animal(4, 'Ocean bird', { taxonomicClass: 'bird', habitatTypes: ['ocean'] }),
    ]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Ocean bird');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Forest mammal');
  });

  it('renders up to eight similar animals in a single scrollable row', async () => {
    const candidates = Array.from({ length: 10 }, (_, index) =>
      animal(index + 2, `Forest mammal ${index}`, { habitatTypes: ['forest'] }),
    );
    const { element } = await setup(vi.fn(() => of(candidates)));
    const row = element.querySelector<HTMLElement>('.card-row')!;

    expect(element.querySelectorAll('app-animal-card')).toHaveLength(8);
    expect(row.classList.contains('card-row--carousel')).toBe(true);
    expect(row.hasAttribute('appHorizontalWheel')).toBe(true);
    expect(getComputedStyle(row).gridAutoFlow).toBe('column');
    expect(element.querySelector('.similar-controls')).toBeNull();
  });

  it('shows scroll controls only when the row overflows and disables them at its ends', async () => {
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

  it('supports ArrowLeft and ArrowRight when a mobile row overflows', async () => {
    const candidate = animal(2, 'Forest mammal', { habitatTypes: ['forest'] });
    const { fixture, element } = await setup(vi.fn(() => of([candidate])));
    const row = element.querySelector<HTMLElement>('.card-row')!;
    const scrollBy = vi.fn();
    Object.defineProperties(row, {
      clientWidth: { configurable: true, value: 500 },
      scrollWidth: { configurable: true, value: 900 },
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
  });
});
