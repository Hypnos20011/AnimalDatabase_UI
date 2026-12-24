import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { AnimalForm } from './animal-form';
import { AnimalService } from '../shared/animal.service';
import { WikipediaImport } from '../animal-model/wikipedia-import.model';
import { provideFormOptions } from './animal-form-test-support';

function okapi(overrides: Partial<WikipediaImport> = {}): WikipediaImport {
  return {
    commonName: 'Okapi',
    scientificName: 'Okapia johnstoni',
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
    ...overrides,
  } as WikipediaImport;
}

describe('AnimalForm English UI', () => {
  beforeEach(() => TestBed.resetTestingModule());

  function setup(overrides: Record<string, unknown> = {}) {
    const service = {
      getAll: vi.fn(() => of([])),
      create: vi.fn((): Observable<unknown> => of({ id: 5 })),
      importFromWikipedia: vi.fn(() => of(okapi())),
      ...overrides,
    };
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter([{ path: 'animals/:id', redirectTo: '/' }]),
        { provide: AnimalService, useValue: service },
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
    const element = fixture.nativeElement as HTMLElement;
    return { fixture, form, element, service };
  }

  it('shows English labels and the empty image preview hint', () => {
    const { fixture, form, element } = setup();
    expect(element.querySelector('h2')?.textContent).toBe('Add animal');
    expect(element.textContent).toContain('Scientific name');
    expect(
      element.querySelector('fieldset.images legend > span:first-child')?.textContent?.trim(),
    ).toBe('Pictures');
    expect(element.querySelector('.preview-hint')?.textContent?.trim()).toBe(
      'No picture yet. If Wikipedia has none, paste an image URL from Wikimedia Commons.',
    );
    expect(element.querySelector('input[formControlName="attribution"]')).toBeNull();
    expect(element.querySelector('input[formControlName="licenseName"]')).toBeNull();
    form.imageRows.at(0).get('url')?.setValue('https://openverse.org/image/123');
    fixture.detectChanges();
    expect(element.textContent).toContain(
      'The licence and credit will appear here after the source is checked.',
    );
    expect(element.querySelector('button[type=submit]')?.textContent?.trim()).toBe('Save');
  });

  it('shows the API message for a non-animal article without filling the form', () => {
    const importFromWikipedia = vi.fn(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { detail: "That article isn't about an animal." },
          }),
      ),
    );
    const { fixture, form, element } = setup({ importFromWikipedia });
    form.form.controls.commonName.setValue('Unchanged animal');
    form.wikiUrl.set('https://en.wikipedia.org/wiki/Not_an_animal');

    form.importFromWikipedia();
    fixture.detectChanges();

    expect(form.form.controls.commonName.value).toBe('Unchanged animal');
    expect(element.querySelector('.wiki-import .field-error')?.textContent?.trim()).toBe(
      "That article isn't about an animal.",
    );
  });

  it('shows English class, IUCN and habitat chip labels without changing stored values', () => {
    const { element } = setup();
    const option = (control: string, value: string) =>
      element.querySelector(
        `select[formControlName=${control}] option[value="${value}"]`,
      ) as HTMLOptionElement;
    expect(option('taxonomicClass', 'mammal').textContent).toBe('Mammal');
    expect(option('iucnStatus', 'least concern').textContent).toBe('Least concern');
    expect(option('iucnStatus', '').textContent).toBe('Choose a status');
    expect(element.querySelector('.habitat-types legend')?.textContent?.trim()).toBe('Habitat *');
    const habitatLabel = (value: string) =>
      Array.from(element.querySelectorAll<HTMLLabelElement>('.habitat-type-option'))
        .find((label) => label.querySelector('input')?.value === value)
        ?.textContent?.trim();
    expect(habitatLabel('deep sea')).toBe('Deep sea');
    expect(habitatLabel('savanna')).toBe('Savanna');
    expect(habitatLabel('coral reef')).toBe('Coral reef');
    expect(habitatLabel('urban')).toBe('Urban');
    expect(element.querySelector('.habitat-types input[value=""]')).toBeNull();
  });

  it('preselects Wikipedia habitat suggestions without removing existing chips or exceeding five', () => {
    const { fixture, form, element } = setup({
      importFromWikipedia: vi.fn(() =>
        of(
          okapi({
            habitat: 'Tide pools and coral reefs',
            suggestedHabitatTypes: ['coral reef', 'coast'],
          }),
        ),
      ),
    });
    form.form.controls.habitatTypes.setValue(['forest', 'wetland', 'ocean', 'caves']);
    form.wikiUrl.set('Blue-ringed octopus');

    form.importFromWikipedia();
    fixture.detectChanges();

    expect(form.form.controls.habitatTypes.value).toEqual([
      'forest',
      'wetland',
      'ocean',
      'caves',
      'coral reef',
    ]);
    expect(form.wikiHabitatSuggested()).toBe(true);
    expect(element.textContent).toContain('These habitat types were suggested from Wikipedia.');
    expect(Object.keys(form.form.controls)).not.toContain('habitat');
  });

  it('drops unknown and wrongly cased Wikipedia habitat suggestions', () => {
    const { fixture, form } = setup({
      importFromWikipedia: vi.fn(() =>
        of(
          okapi({
            suggestedHabitatTypes: ['FOREST', 'not-a-real-habitat', 'coral reef', 'coral reef'],
          }),
        ),
      ),
    });
    form.form.controls.habitatTypes.setValue([]);
    form.wikiUrl.set('Blue-ringed octopus');

    form.importFromWikipedia();
    fixture.detectChanges();

    expect(form.form.controls.habitatTypes.value).toEqual(['coral reef']);
  });


  it('shows English validation messages and rejects a reversed measurement range', () => {
    const { fixture, form, element } = setup();
    form.addMeasurement('weight');
    form.form.controls.commonName.setValue('');
    form.form.patchValue({ weightMin: 10, weightMax: 5, lifespanMax: 2.5 });
    form.submit();
    fixture.detectChanges();
    const text = element.textContent ?? '';
    expect(text).toContain('Common name is required.');
    expect(text).toContain('Enter a valid range; the minimum must not exceed the maximum.');
    expect(form.form.controls.lifespanMax.valid).toBe(true);
  });

  it('reports a Wikipedia fill in English with plural counts', () => {
    const { form } = setup();
    form.wikiUrl.set('Okapi');
    form.importFromWikipedia();
    expect(form.importMessage()).toBe(
      'Filled in 2 fields from Wikipedia. Check them before saving.',
    );
  });

  it('uses the singular for one filled field', () => {
    const { form } = setup({
      importFromWikipedia: vi.fn(() => of(okapi({ scientificName: null }))),
    });
    form.wikiUrl.set('Okapi');
    form.importFromWikipedia();
    expect(form.importMessage()).toBe('Filled in 1 field from Wikipedia. Check it before saving.');
  });

  it('reports rate limits in English', () => {
    const { form } = setup({
      importFromWikipedia: vi.fn(() =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 429,
              headers: new HttpHeaders({ 'Retry-After': '20' }),
            }),
        ),
      ),
    });
    form.wikiUrl.set('Okapi');
    form.importFromWikipedia();
    expect(form.importError()).toBe('Too many lookups. Try again in 20 seconds.');
  });

  it('saves an unspecified image without a generated caption', () => {
    const { form, service } = setup();
    form.form.patchValue({ commonName: 'Okapi', rangeRegion: 'Worldwide' });
    form.form.controls.habitatTypes.setValue(['forest']);
    form.imageRows.at(0).get('url')?.setValue('https://upload.wikimedia.org/okapi.jpg');
    form.imageRows.at(0).patchValue({ focusX: 50, focusY: 50 });
    form.submit();
    expect(service.create).toHaveBeenCalledWith(
      expect.objectContaining({
        images: [expect.objectContaining({ kind: 'unspecified', caption: null })],
      }),
    );
  });

  it('does not render translation controls or actions', () => {
    const { form, element } = setup();

    expect(Object.keys(form.form.controls)).not.toContain('commonNameDe');
    expect(Object.keys(form.form.controls)).not.toContain('commonNameFr');
    expect(element.querySelector('.translation-actions')).toBeNull();
    expect(element.querySelector('.translation-texts')).toBeNull();
  });
});
