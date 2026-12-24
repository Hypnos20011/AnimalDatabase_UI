import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { AnimalForm } from './animal-form';
import { provideFormOptions } from './animal-form-test-support';

describe('AnimalForm duplicate names', () => {
  const existing: Animal[] = [
    {
      id: 12,
      commonName: 'Okapi',
      scientificName: 'Okapia johnstoni',
    } as Animal,
    {
      id: 18,
      commonName: 'Shoebill',
      scientificName: 'Balaeniceps rex',
    } as Animal,
  ];

  beforeEach(() => TestBed.resetTestingModule());

  function setup(id?: string) {
    const loaded = existing[0];
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter([{ path: 'animals/:id', redirectTo: '/' }]),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of(existing)),
            getById: vi.fn(() => of(loaded)),
            getImages: vi.fn(() => of([])),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return {
      fixture,
      form: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement,
    };
  }

  it('warns when a common name matches after case and spacing are normalized', () => {
    const { fixture, form, element } = setup();
    form.form.controls.commonName.setValue('  OKAPI  ');
    fixture.detectChanges();

    expect(form.duplicates().map((animal) => animal.id)).toEqual([12]);
    expect(element.querySelector('.duplicate-warning')?.textContent).toContain(
      'Already in the database:',
    );
    expect(element.querySelector('.duplicate-warning a')?.getAttribute('href')).toBe('/animals/12');
    expect(element.querySelector('.duplicate-warning')?.textContent).toContain('Okapi');
  });

  it('warns when only the scientific name matches an existing animal', () => {
    const { fixture, form, element } = setup();
    form.form.controls.commonName.setValue('Forest giraffe');
    form.form.controls.scientificName.setValue('  okapia   johnstoni ');
    fixture.detectChanges();

    expect(form.duplicates().map((animal) => animal.id)).toEqual([12]);
    expect(element.querySelector('.duplicate-warning a')?.getAttribute('href')).toBe('/animals/12');
  });

  it('does not treat the animal being edited as a duplicate of itself', () => {
    const { fixture, form, element } = setup('12');
    fixture.detectChanges();

    expect(form.form.controls.commonName.value).toBe('Okapi');
    expect(form.duplicates()).toEqual([]);
    expect(element.querySelector('.duplicate-warning')).toBeNull();

    form.form.controls.commonName.setValue('Shoebill');
    fixture.detectChanges();
    expect(form.duplicates().map((animal) => animal.id)).toEqual([18]);
  });

  it('hides the warning when the typed names do not match the catalog', () => {
    const { fixture, form, element } = setup();
    form.form.controls.commonName.setValue('Aye-aye');
    form.form.controls.scientificName.setValue('Daubentonia madagascariensis');
    fixture.detectChanges();

    expect(form.duplicates()).toEqual([]);
    expect(element.querySelector('.duplicate-warning')).toBeNull();
  });
});
