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
        { provide: LanguageService, useValue: { t: vi.fn(() => 'Similar animals') } },
      ],
    });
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

    fixture.componentRef.setInput('animal', animal(3, 'Another current'));
    fixture.componentRef.setInput('language', 'de');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.animal().id).toBe(3);
    expect(publicAnimals).toHaveBeenCalledWith('de');
    expect(publicAnimals).toHaveBeenCalledTimes(2);
  });
});
