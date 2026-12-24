import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { AnimalForm } from './animal-form';
import { AnimalService } from '../shared/animal.service';
import { Animal } from '../animal-model/animal.model';
import { WikipediaImport } from '../animal-model/wikipedia-import.model';
import { provideFormOptions } from './animal-form-test-support';

@Component({ standalone: true, template: '' })
class TestRoute {}

const testRoutes = [
  { path: 'animals', component: TestRoute },
  { path: 'animals/:id', component: TestRoute },
];

const importResult = (iucnTaxonId: number | null): WikipediaImport => ({
  commonName: null,
  scientificName: null,
  family: null,
  taxonomicClass: null,
  lengthMmMin: null,
  lengthMmMax: null,
  heightMmMin: null,
  heightMmMax: null,
  weightGramsMin: null,
  weightGramsMax: null,
  lifespanMonthsMin: null,
  lifespanMonthsMax: null,
  iucnStatus: null,
  iucnTaxonId,
  habitat: null,
  suggestedHabitatTypes: [],
  profile: null,
  imageUrl: null,
  attribution: null,
  sourcePageUrl: null,
  licenseName: null,
  licenseUrl: null,
  sourceUrl: null,
  warnings: [],
});

const oldAnimal: Animal = {
  id: 17,
  commonName: 'Okapi',
  scientificName: null,
  family: null,
  taxonomicClass: null,
  lengthMmMin: null,
  lengthMmMax: null,
  wingspanMmMin: null,
  wingspanMmMax: null,
  legSpanMmMin: null,
  legSpanMmMax: null,
  heightMmMin: null,
  heightMmMax: null,
  weightGramsMin: null,
  weightGramsMax: null,
  lifespanMonthsMin: null,
  lifespanMonthsMax: null,
  iucnStatus: null,
  iucnTaxonId: null,
  habitat: 'Forest canopy',
  habitatTypes: ['forest'],
  rangeAreas: ['africa'],
  rangeRegion: 'Africa',
  dangerLevel: null,
  activityPattern: null,
  skittishness: null,
  handlingOk: null,
  rangeKind: null,
  profile: null,
  sourceUrl: null,
  thumbnailUrl: null,
  thumbnail: null,
  status: 'approved',
  submittedBy: 'admin',
  reviewedAt: null,
  reviewNote: null,
  createdAt: '',
  updatedAt: '',
};

describe('AnimalForm IUCN status and taxon ID', () => {
  function setup(
    importFromWikipedia = vi.fn(() => of(importResult(null))),
    create: () => Observable<unknown> = vi.fn(() => of({ status: 'approved' })),
  ) {
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter(testRoutes),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            getById: vi.fn(() => of(oldAnimal)),
            getImages: vi.fn(() => of([])),
            create,
            update: vi.fn(() => of(oldAnimal)),
            importFromWikipedia,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.detectChanges();
    const form = fixture.componentInstance;
    form.form.patchValue({
      commonName: 'Okapi',
      iucnStatus: 'least concern',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });
    return { fixture, form, create, importFromWikipedia };
  }

  it('shows the English taxon ID label', () => {
    const { fixture } = setup();
    const labels = fixture.nativeElement.querySelectorAll('label') as NodeListOf<HTMLLabelElement>;
    const label = Array.from(labels).find((candidate) =>
      candidate.textContent?.includes('IUCN taxon ID'),
    );
    expect(label).toBeDefined();
    expect(label?.querySelector('[formControlName="iucnTaxonId"]')).not.toBeNull();
  });

  it('offers and saves not evaluated after data deficient', () => {
    const { fixture, form, create } = setup();
    const select = fixture.nativeElement.querySelector(
      'select[formControlName="iucnStatus"]',
    ) as HTMLSelectElement;
    const options = Array.from(select.options);
    const dataDeficientIndex = options.findIndex((option) => option.value === 'data deficient');
    const notEvaluated = options[dataDeficientIndex + 1];

    expect(notEvaluated.value).toBe('not evaluated');
    expect(notEvaluated.textContent?.trim()).toBe('Not evaluated');
    expect(options[0].textContent?.trim()).toBe('Choose a status');
    expect(options[0].disabled).toBe(true);
    expect(options.some((option) => option.textContent?.trim() === 'Not set')).toBe(false);

    form.form.controls.iucnStatus.setValue('not evaluated');
    form.submit();

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ iucnStatus: 'not evaluated' }));
  });

  it('requires an IUCN status and blocks saving without one', () => {
    const { fixture, form, create } = setup();
    const select = fixture.nativeElement.querySelector(
      'select[formControlName="iucnStatus"]',
    ) as HTMLSelectElement;
    form.form.controls.iucnStatus.setValue('');

    expect(form.form.controls.iucnStatus.invalid).toBe(true);
    expect(select.options[0].value).toBe('');
    expect(select.options[0].textContent?.trim()).toBe('Choose a status');

    form.submit();
    fixture.detectChanges();

    expect(create).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'IUCN status is required.',
    );
  });

  it('shows a required error for an old animal whose IUCN status is empty', () => {
    const { fixture, form } = setup();
    fixture.componentRef.setInput('id', '17');
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector(
      'select[formControlName="iucnStatus"]',
    ) as HTMLSelectElement;
    expect(form.form.controls.iucnStatus.value).toBe('');
    expect(select.options[0].textContent?.trim()).toBe('Choose a status');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'IUCN status is required.',
    );
  });

  it('fills the required status when Wikipedia import finds one', () => {
    const importFromWikipedia = vi.fn(() =>
      of({ ...importResult(null), iucnStatus: 'vulnerable' }),
    );
    const { form } = setup(importFromWikipedia);
    form.form.controls.iucnStatus.setValue('');
    form.wikiUrl.set('https://en.wikipedia.org/wiki/Okapi');

    form.importFromWikipedia();

    expect(form.form.controls.iucnStatus.value).toBe('vulnerable');
    expect(form.form.controls.iucnStatus.valid).toBe(true);
  });

  it('shows the API required-status validation message beside the field', () => {
    const create = vi.fn((): Observable<unknown> =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { errors: { IucnStatus: ['IUCN status is required.'] } },
          }),
      ),
    );
    const { fixture, form } = setup(undefined, create);

    form.submit();
    fixture.detectChanges();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('#iucn-status-error')?.textContent,
    ).toContain('IUCN status is required.');
    expect(form.form.controls.iucnStatus.invalid).toBe(true);
  });

  it('shows a scalar API status validation message beside the field', () => {
    const create = vi.fn((): Observable<unknown> =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { errors: { IucnStatus: 'IUCN status is required.' } },
          }),
      ),
    );
    const { fixture, form } = setup(undefined, create);

    form.submit();
    fixture.detectChanges();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('#iucn-status-error')?.textContent,
    ).toContain('IUCN status is required.');
    expect(form.form.controls.iucnStatus.invalid).toBe(true);
  });

  it('imports the taxon ID and clears a previous import when a later import omits it', () => {
    const importFromWikipedia = vi
      .fn()
      .mockReturnValueOnce(of(importResult(22697583)))
      .mockReturnValueOnce(of(importResult(null)));
    const { form } = setup(importFromWikipedia);
    form.wikiUrl.set('https://en.wikipedia.org/wiki/Okapi');
    form.importFromWikipedia();
    expect(form.form.controls.iucnTaxonId.value).toBe(22697583);

    form.importFromWikipedia();
    expect(form.form.controls.iucnTaxonId.value).toBeNull();
  });

  it('preserves a manually edited taxon ID when a later import omits it', () => {
    const importFromWikipedia = vi
      .fn()
      .mockReturnValueOnce(of(importResult(22697583)))
      .mockReturnValueOnce(of(importResult(null)));
    const { form } = setup(importFromWikipedia);
    form.wikiUrl.set('https://en.wikipedia.org/wiki/Okapi');
    form.importFromWikipedia();
    form.form.controls.iucnTaxonId.setValue(42);

    form.importFromWikipedia();
    expect(form.form.controls.iucnTaxonId.value).toBe(42);
  });

  it('saves an empty taxon ID as null', () => {
    const { form, create } = setup();
    form.submit();

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ iucnTaxonId: null }));
  });

  it.each([0, -1, 1.5])('blocks saving taxon ID %s', (value) => {
    const { fixture, form, create } = setup();
    form.form.controls.iucnTaxonId.setValue(value);
    form.submit();
    fixture.detectChanges();

    expect(create).not.toHaveBeenCalled();
    expect(form.form.controls.iucnTaxonId.invalid).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Enter a whole number greater than 0.',
    );
  });

  it('submits a valid taxon ID as a number', () => {
    const { form, create } = setup();
    form.form.controls.iucnTaxonId.setValue(22697583);
    form.submit();

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ iucnTaxonId: 22697583 }));
  });
});
