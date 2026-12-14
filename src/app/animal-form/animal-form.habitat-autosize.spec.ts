import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { AnimalForm } from './animal-form';
import { provideFormOptions } from './animal-form-test-support';

describe('AnimalForm Habitat type chips', () => {
  const loadedAnimal = {
    id: 1,
    commonName: 'Okapi',
    habitat: 'Forest canopy',
    habitatTypes: ['forest'],
  } as Animal;

  function setup(id?: string) {
    const animalService = {
      getAll: vi.fn(() => of([])),
      getById: vi.fn(() => of(loadedAnimal)),
      getImages: vi.fn(() => of([])),
      create: vi.fn((_payload: unknown) => of({ id: 2, status: 'approved' } as Animal)),
      update: vi.fn(() => of(loadedAnimal)),
    };

    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter([]),
        { provide: AnimalService, useValue: animalService },
      ],
    });

    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AnimalForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    fixture.componentInstance.form.patchValue({
      commonName: 'Okapi',
      iucnStatus: 'least concern',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });

    return {
      fixture,
      form: fixture.componentInstance,
      animalService,
      element: fixture.nativeElement as HTMLElement,
    };
  }

  it('uses the required habitat chips without rendering a free-text control', () => {
    const { form, element } = setup('1');

    expect(element.querySelector('.habitat-types legend')?.textContent?.trim()).toBe('Habitat *');
    expect(element.querySelector('textarea[formControlName="habitat"]')).toBeNull();
    expect(Object.keys(form.form.controls)).not.toContain('habitat');
    expect(form.form.controls.habitatTypes.value).toEqual(['forest']);
  });

  it('requires at least one selected habitat type before saving', () => {
    const { fixture, form, animalService, element } = setup();
    form.form.controls.habitatTypes.setValue([]);

    form.submit();
    fixture.detectChanges();

    expect(animalService.create).not.toHaveBeenCalled();
    expect(form.form.controls.habitatTypes.hasError('required')).toBe(true);
    expect(element.textContent).toContain('Choose at least one habitat type.');
  });

  it('enforces the five-type limit and excludes free habitat text from the request', () => {
    const { fixture, form, animalService, element } = setup();
    form.form.controls.habitatTypes.setValue([
      'forest',
      'tropical rainforest',
      'grassland',
      'savanna',
      'desert',
    ]);
    fixture.detectChanges();

    expect(form.habitatTypesFull()).toBe(true);
    expect(
      element.querySelector<HTMLInputElement>('.habitat-type-option input[value="mountains"]')
        ?.disabled,
    ).toBe(true);

    form.submit();

    expect(animalService.create).toHaveBeenCalledOnce();
    expect(animalService.create.mock.calls[0][0]).not.toHaveProperty('habitat');
  });
});
