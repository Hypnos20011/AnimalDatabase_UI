import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { of, Subject, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalImage } from '../animal-model/animal-image.model';
import { AnimalService } from '../shared/animal.service';
import { AnimalEvolution } from './animal-evolution.model';
import { AnimalEvolutionPage } from './animal-evolution';
import { AnimalEvolutionService } from './animal-evolution.service';

const animal = {
  id: 12,
  commonName: 'Narwhal',
  scientificName: 'Monodon monoceros',
} as Animal;

const history: AnimalEvolution = {
  scientificName: 'Monodon monoceros',
  lead: 'Whales began as land animals.',
  dated: true,
  note: 'Not to scale.',
  stops: [],
  facts: [],
  uncertain: [],
  relatives: {
    title: 'Closest living relative',
    text: 'Beluga.',
    source: null,
    scientificNames: [],
  },
};

const image = { id: 1, url: '/images/narwhal.jpg' } as AnimalImage;

describe('AnimalEvolutionPage', () => {
  let animalService: {
    getById: ReturnType<typeof vi.fn>;
    getImages: ReturnType<typeof vi.fn>;
  };
  let evolutionService: { getByScientificName: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    animalService = {
      getById: vi.fn(() => of(animal)),
      getImages: vi.fn(() => of([image])),
    };
    evolutionService = { getByScientificName: vi.fn(() => of(history)) };
    TestBed.configureTestingModule({
      imports: [AnimalEvolutionPage],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: animalService },
        { provide: AnimalEvolutionService, useValue: evolutionService },
      ],
    });
  });

  function createPage() {
    const fixture = TestBed.createComponent(AnimalEvolutionPage);
    fixture.componentRef.setInput('id', '12');
    fixture.detectChanges();
    return fixture;
  }

  it('shows Loading while the animal request is pending', () => {
    const pendingAnimal = new Subject<Animal>();
    animalService.getById.mockReturnValue(pendingAnimal);

    const fixture = createPage();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Loading...');
  });

  it('shows the animal and its evolution lead when both load', () => {
    const fixture = createPage();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('.back-link')?.textContent?.trim()).toBe('Back to Narwhal');
    expect(page.querySelector('.back-link')?.getAttribute('href')).toBe('/animals/12');
    expect(page.querySelector('.kicker')?.textContent?.trim()).toBe('Evolution');
    expect(page.querySelector('h2')?.textContent?.trim()).toBe('Narwhal');
    expect(page.querySelector('.lead')?.textContent?.trim()).toBe(history.lead);
    expect(page.querySelector('.animal-image img')?.getAttribute('src')).toBe(image.url);
    expect(TestBed.inject(Title).getTitle()).toBe('Narwhal evolution · Unusual Animals');
    fixture.destroy();
    expect(TestBed.inject(Title).getTitle()).toBe('Unusual Animals');
  });

  it('cancels the previous request when the id changes', () => {
    const firstRequest = new Subject<Animal>();
    const secondRequest = new Subject<Animal>();
    animalService.getById.mockImplementation((id: number) =>
      id === 12 ? firstRequest : secondRequest,
    );

    const fixture = createPage();
    fixture.componentRef.setInput('id', '13');
    fixture.detectChanges();

    expect(firstRequest.observed).toBe(false);
    expect(secondRequest.observed).toBe(true);
  });

  it('shows the page when only the images fail', () => {
    animalService.getImages.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    const fixture = createPage();

    expect((fixture.nativeElement as HTMLElement).querySelector('h2')?.textContent?.trim()).toBe(
      'Narwhal',
    );
    expect((fixture.nativeElement as HTMLElement).querySelector('.state-message')).toBeNull();
  });

  it('shows the no-history state', () => {
    evolutionService.getByScientificName.mockReturnValue(of(null));

    const fixture = createPage();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'No evolution page for this animal yet.',
    );
  });

  it('shows the not-found state for a missing animal', () => {
    animalService.getById.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));

    const fixture = createPage();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Animal not found.');
  });

  it('shows an error and lets the user retry', () => {
    evolutionService.getByScientificName
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404 })))
      .mockReturnValue(of(history));

    const fixture = createPage();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('.state-message')?.textContent?.trim()).toBe(
      'Could not load this evolution page.',
    );
    page.querySelector<HTMLButtonElement>('button')?.click();
    fixture.detectChanges();

    expect(animalService.getById).toHaveBeenCalledTimes(2);
    expect((fixture.nativeElement as HTMLElement).querySelector('h2')?.textContent?.trim()).toBe(
      'Narwhal',
    );
  });
});
