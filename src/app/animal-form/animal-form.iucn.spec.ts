import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AnimalForm } from './animal-form';
import { AnimalService } from '../shared/animal.service';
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
  rangeRegion: null,
  profile: null,
  imageUrl: null,
  attribution: null,
  sourcePageUrl: null,
  licenseName: null,
  licenseUrl: null,
  sourceUrl: null,
  warnings: [],
});

describe('AnimalForm IUCN taxon ID', () => {
  function setup(importFromWikipedia = vi.fn(() => of(importResult(null)))) {
    const create = vi.fn(() => of({ status: 'approved' }));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter(testRoutes),
        {
          provide: AnimalService,
          useValue: { getAll: vi.fn(() => of([])), create, importFromWikipedia },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.detectChanges();
    const form = fixture.componentInstance;
    form.form.patchValue({
      commonName: 'Okapi',
      habitat: 'Forest canopy',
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

    form.form.controls.iucnStatus.setValue('not evaluated');
    form.submit();

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ iucnStatus: 'not evaluated' }));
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
