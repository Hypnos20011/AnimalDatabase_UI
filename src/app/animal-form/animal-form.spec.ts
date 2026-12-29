import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AnimalForm } from './animal-form';
import { AnimalService, type ImageCreditLookup } from '../shared/animal.service';
import { AdminKeyService } from '../admin/admin-key.service';
import { WikipediaImport } from '../animal-model/wikipedia-import.model';
import type { RangeSuggestion } from '../animal-model/wikipedia-import.model';
import { Animal, NewAnimal } from '../animal-model/animal.model';
import { FormOptionsService } from '../shared/form-options.service';
import {
  FORM_OPTIONS_FIXTURE,
  provideAdminRole,
  provideFormOptions,
} from './animal-form-test-support';
import { it } from 'vitest';

@Component({ standalone: true, template: '' })
class TestRoute {}

const testRoutes = [
  { path: 'animals', component: TestRoute },
  { path: 'animals/:id', component: TestRoute },
];

function shoebill(overrides: Partial<WikipediaImport> = {}): WikipediaImport {
  return {
    commonName: 'Shoebill',
    scientificName: 'Balaeniceps rex',
    family: 'Balaenicipitidae',
    taxonomicClass: 'bird',
    lengthMmMin: 1000,
    lengthMmMax: 1400,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: 4000,
    weightGramsMax: 7000,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    iucnStatus: 'vulnerable',
    iucnTaxonId: null,
    habitat: 'Freshwater swamps',
    suggestedHabitatTypes: ['freshwater', 'wetland'],
    profile: '\n\nFun fact: ',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/a1/Shoebill.jpg',
    attribution: 'Charles J. Sharp',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Shoebill.jpg',
    licenseName: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://en.wikipedia.org/wiki/Shoebill',
    warnings: [],
    ...overrides,
  };
}

const emptyMeasurements = {
  lengthMmMin: null,
  lengthMmMax: null,
  heightMmMin: null,
  heightMmMax: null,
  weightGramsMin: null,
  weightGramsMax: null,
  lifespanMonthsMin: null,
  lifespanMonthsMax: null,
};

function makeFormValid(form: AnimalForm): void {
  const value = form.form.getRawValue();
  form.form.patchValue({
    commonName: value.commonName?.trim() ? value.commonName : 'Test animal',
    iucnStatus: value.iucnStatus?.trim() ? value.iucnStatus : 'least concern',
    habitatTypes: value.habitatTypes.length > 0 ? value.habitatTypes : ['forest'],
    rangeRegion: value.rangeRegion?.trim() ? value.rangeRegion : 'Worldwide',
  });
  for (const row of form.imageRows.controls) {
    const url = row.get('url')?.value;
    if (typeof url === 'string' && url.trim() && form.isNewPhoto(row)) {
      row.patchValue({ focusX: 50, focusY: 50 });
    }
  }
}

beforeEach(() => {
  TestBed.configureTestingModule({ providers: [provideFormOptions(), provideAdminRole('tester')] });
});

describe('AnimalForm Wikipedia lookup', () => {
  function setup(data: WikipediaImport, id?: string) {
    const savedAnimal = {
      id: Number(id ?? 2),
      commonName: 'Saved animal',
      scientificName: null,
      family: null,
      taxonomicClass: null,
      ...emptyMeasurements,
      iucnStatus: 'least concern',
      iucnTaxonId: null,
      habitat: null,
      habitatTypes: ['forest'],
      rangeRegion: 'Saved range',
      dangerLevel: null,
      activityPattern: null,
      skittishness: null,
      handlingOk: null,
      rangeKind: null,
      profile: 'Saved profile text. Fun fact: Saved fact.',
      sourceUrl: null,
      thumbnailUrl: null,
      thumbnail: null,
      status: 'approved',
      submittedBy: 'admin',
      reviewedAt: null,
      reviewNote: null,
      createdAt: '',
      updatedAt: '',
    } as Animal;
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter(testRoutes),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            getById: vi.fn(() => of(savedAnimal)),
            getImages: vi.fn(() => of([])),
            importFromWikipedia: vi.fn(() => of(data)),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('preselects suggested habitat types without filling range text from the lookup', () => {
    const form = setup(shoebill());
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    expect(form.form.controls.habitatTypes.value).toEqual(['freshwater', 'wetland']);
    expect(Object.keys(form.form.controls)).not.toContain('habitat');
    expect(form.form.controls.rangeRegion.value).toBe('');
    expect(form.importMessage()).toContain('Filled in 16 fields');
  });

  it('starts new profiles with only the exact fun-fact marker', () => {
    const marker = '\n\nFun fact: ';
    const form = setup(shoebill({ profile: marker }));
    expect(form.form.controls.profile.value).toBe(marker);
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    expect(form.form.controls.profile.value).toBe(marker);
  });

  it('keeps existing profile text unchanged when importing into an edit form', () => {
    const marker = '\n\nFun fact: ';
    const editing = setup(shoebill({ profile: marker }), '2');
    editing.wikiUrl.set('Shoebill');
    editing.importFromWikipedia();
    expect(editing.form.controls.profile.value).toBe('Saved profile text. Fun fact: Saved fact.');
  });

  it('fills canonical measurements including height in appropriate display units', () => {
    const form = setup(
      shoebill({
        lengthMmMin: 1000,
        lengthMmMax: 1400,
        heightMmMin: 500,
        heightMmMax: 800,
        weightGramsMin: 2,
        weightGramsMax: 5,
        lifespanMonthsMin: 6,
        lifespanMonthsMax: 18,
      }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    expect(form.form.getRawValue()).toEqual(
      expect.objectContaining({
        lengthMin: 1,
        lengthMax: 1.4,
        lengthUnit: 'm',
        heightMin: 50,
        heightMax: 80,
        heightUnit: 'cm',
        weightMin: 2,
        weightMax: 5,
        weightUnit: 'g',
        lifespanMin: 6,
        lifespanMax: 18,
        lifespanUnit: 'month',
      }),
    );
    expect(form.importMessage()).toContain('Filled in 20 fields');
  });

  it('fills the existing default measurement rows without duplicating or dropping them', () => {
    const form = setup(
      shoebill({
        lengthMmMin: 1000,
        lengthMmMax: 1400,
        weightGramsMin: 4000,
        weightGramsMax: 7000,
      }),
    );
    expect(form.measurementRows()).toEqual(['length', 'height', 'weight', 'lifespan']);

    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();

    expect(form.measurementRows()).toEqual(['length', 'height', 'weight', 'lifespan']);
  });

  it('shows imported measurement inputs with at most two decimals', () => {
    const form = setup(
      shoebill({
        weightGramsMin: 1794,
        weightGramsMax: 2107,
      }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();

    expect(form.form.controls.weightUnit.value).toBe('kg');
    expect(form.form.controls.weightMin.value).toBe(1.79);
    expect(form.form.controls.weightMax.value).toBe(2.11);
  });

  it('does not round a small imported measurement to zero', () => {
    const tiny = setup(shoebill({ weightGramsMin: 0.002, weightGramsMax: 0.002 }));
    tiny.wikiUrl.set('Shoebill');
    tiny.importFromWikipedia();
    expect(tiny.form.controls.weightMin.value).toBe(0.002);
  });

  it('keeps typed precision until a unit change rounds the displayed value', () => {
    const form = setup(shoebill());
    form.form.controls.weightMin.setValue(1.794);
    expect(form.form.controls.weightMin.value).toBe(1.794);

    form.form.controls.weightUnit.setValue('g');
    form.changeUnit('weight');
    expect(form.form.controls.weightMin.value).toBe(1794);

    form.form.controls.weightUnit.setValue('kg');
    form.changeUnit('weight');
    expect(form.form.controls.weightMin.value).toBe(1.79);
  });

  it('fills image credit fields from the lookup', () => {
    const form = setup(shoebill());
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    const image = form.imageRows.at(0);
    expect(image.get('url')?.value).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/a/a1/Shoebill.jpg',
    );
    expect(image.get('attribution')?.value).toBe('Charles J. Sharp');
    expect(image.get('sourcePageUrl')?.value).toBe(
      'https://commons.wikimedia.org/wiki/File:Shoebill.jpg',
    );
    expect(image.get('licenseName')?.value).toBe('CC BY-SA 4.0');
    expect(image.get('licenseUrl')?.value).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
  });

  it('replaces photo credits with the imported photo data', () => {
    const form = setup(shoebill());
    const image = form.imageRows.at(0);
    image.get('attribution')?.setValue('My photographer');
    image.get('sourcePageUrl')?.setValue('https://example.com/my-source');
    image.get('licenseName')?.setValue('My licence');
    image.get('licenseUrl')?.setValue('https://example.com/my-licence');

    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();

    expect(image.get('attribution')?.value).toBe('Charles J. Sharp');
    expect(image.get('sourcePageUrl')?.value).toBe(
      'https://commons.wikimedia.org/wiki/File:Shoebill.jpg',
    );
    expect(image.get('licenseName')?.value).toBe('CC BY-SA 4.0');
    expect(image.get('licenseUrl')?.value).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
  });

  it('keeps selected habitat types and range when the lookup has none', () => {
    const form = setup(shoebill({ habitat: null, suggestedHabitatTypes: [] }));
    form.form.controls.habitatTypes.setValue(['wetland']);
    form.form.controls.rangeRegion.setValue('South Sudan');
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    expect(form.form.controls.habitatTypes.value).toEqual(['wetland']);
    expect(form.form.controls.rangeRegion.value).toBe('South Sudan');
    expect(form.importMessage()).toContain('Filled in 15 fields');
  });
});

describe('AnimalForm repeated Wikipedia lookups', () => {
  const catPicture = 'https://upload.wikimedia.org/wikipedia/commons/a/a1/Cat.jpg';
  const octopusPicture = 'https://upload.wikimedia.org/wikipedia/commons/b/b2/Octopus.jpg';

  function setup(...results: WikipediaImport[]) {
    const lookup = vi.fn<typeof AnimalService.prototype.importFromWikipedia>();
    const create = vi.fn(() => of({}));
    for (const result of results) lookup.mockReturnValueOnce(of(result));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter(testRoutes),
        {
          provide: AnimalService,
          useValue: { getAll: vi.fn(() => of([])), importFromWikipedia: lookup, create },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.detectChanges();
    return { fixture, form: fixture.componentInstance, create };
  }

  function lookUp(form: AnimalForm, query: string) {
    form.wikiUrl.set(query);
    form.importFromWikipedia();
  }

  it('preserves manually edited bounds when a partial lookup selects different units', () => {
    const { form, create } = setup(
      shoebill({
        lengthMmMin: 1000,
        lengthMmMax: null,
        heightMmMin: 1000,
        heightMmMax: null,
        weightGramsMin: 1000,
        weightGramsMax: null,
        lifespanMonthsMin: 24,
        lifespanMonthsMax: null,
      }),
      shoebill({
        lengthMmMin: null,
        lengthMmMax: 500,
        heightMmMin: null,
        heightMmMax: 500,
        weightGramsMin: null,
        weightGramsMax: 500,
        lifespanMonthsMin: null,
        lifespanMonthsMax: 18,
      }),
    );
    lookUp(form, 'first');
    expect(form.form.getRawValue()).toEqual(
      expect.objectContaining({
        lengthUnit: 'm',
        heightUnit: 'm',
        weightUnit: 'kg',
        lifespanUnit: 'year',
      }),
    );
    form.form.patchValue({ lengthMin: 0.2, heightMin: 0.3, weightMin: 0.2, lifespanMin: 1 });
    lookUp(form, 'second');
    expect(form.form.getRawValue()).toEqual(
      expect.objectContaining({
        lengthMin: 20,
        lengthMax: 50,
        lengthUnit: 'cm',
        heightMin: 30,
        heightMax: 50,
        heightUnit: 'cm',
        weightMin: 200,
        weightMax: 500,
        weightUnit: 'g',
        lifespanMin: 12,
        lifespanMax: 18,
        lifespanUnit: 'month',
      }),
    );
    makeFormValid(form);
    form.submit();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        lengthMmMin: 200,
        lengthMmMax: 500,
        heightMmMin: 300,
        heightMmMax: 500,
        weightGramsMin: 200,
        weightGramsMax: 500,
        lifespanMonthsMin: 12,
        lifespanMonthsMax: 18,
      }),
    );
  });

  it('clears an unchanged imported bound when comparing its rounded display value', () => {
    const { form } = setup(
      shoebill({
        ...emptyMeasurements,
        lengthMmMin: 12345.67890123,
      }),
      shoebill({
        ...emptyMeasurements,
        lengthMmMax: 5000,
      }),
    );

    lookUp(form, 'first');
    expect(form.form.controls.lengthMin.value).toBe(12.35);
    lookUp(form, 'second');

    expect(form.form.controls.lengthMin.value).toBeNull();
    expect(form.form.controls.lengthMax.value).toBe(5);
    expect(form.form.controls.lengthUnit.value).toBe('m');
  });

  it('imports and saves a 50.4-month lifespan in years while preserving canonical months', () => {
    const { fixture, form, create } = setup(
      shoebill({ ...emptyMeasurements, lifespanMonthsMax: 50.4 }),
    );

    lookUp(form, 'Shoebill');

    expect(form.form.controls.lifespanMax.value).toBe(4.2);
    expect(form.form.controls.lifespanUnit.value).toBe('year');
    fixture.detectChanges();

    const unitSelect = fixture.nativeElement.querySelector(
      'select[aria-label="Lifespan unit"]',
    ) as HTMLSelectElement;
    unitSelect.value = 'month';
    unitSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(form.form.controls.lifespanMax.value).toBe(50.4);
    makeFormValid(form);
    form.submit();

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ lifespanMonthsMin: null, lifespanMonthsMax: 50.4 }),
    );
  });

  it('imports a 25-month lifespan in month units', () => {
    const { form } = setup(shoebill({ ...emptyMeasurements, lifespanMonthsMax: 25 }));

    lookUp(form, 'Shoebill');

    expect(form.form.controls.lifespanMax.value).toBe(25);
    expect(form.form.controls.lifespanUnit.value).toBe('month');
  });

  it('adds and removes the selected image row with the styled controls', () => {
    const { fixture, form } = setup();
    const element = fixture.nativeElement as HTMLElement;
    const urls = [
      'https://example.com/first.jpg',
      'https://example.com/second.jpg',
      'https://example.com/third.jpg',
    ];
    form.imageRows.at(0).get('url')?.setValue(urls[0]);

    const addButton = element.querySelector(
      '.image-actions button.btn-secondary',
    ) as HTMLButtonElement;
    expect(element.querySelectorAll('.image-row')).toHaveLength(1);
    addButton.click();
    fixture.detectChanges();
    form.imageRows.at(1).get('url')?.setValue(urls[1]);
    addButton.click();
    fixture.detectChanges();
    form.imageRows.at(2).get('url')?.setValue(urls[2]);

    const removeButton = element
      .querySelectorAll('.image-row')[1]
      .querySelector('button.btn-danger');
    expect(removeButton).not.toBeNull();
    removeButton?.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();

    expect(form.imageRows.length).toBe(2);
    expect(form.imageRows.at(0).get('url')?.value).toBe(urls[0]);
    expect(form.imageRows.at(1).get('url')?.value).toBe(urls[2]);
    expect(element.querySelectorAll('.image-row')).toHaveLength(2);
  });

  it('replaces the picture from an earlier lookup', () => {
    const { fixture, form } = setup(
      shoebill({ commonName: 'Cat', imageUrl: catPicture }),
      shoebill({ commonName: 'Blue-ringed octopus', imageUrl: octopusPicture }),
    );
    lookUp(form, 'cat');
    form.markPreviewFailed(octopusPicture);
    lookUp(form, 'blue-ringed octopus');
    fixture.detectChanges();
    expect(form.form.controls.commonName.value).toBe('Blue-ringed octopus');
    expect(form.imageRows.at(0).get('url')?.value).toBe(octopusPicture);
    expect(form.previewFailed(octopusPicture)).toBe(false);
    const preview = (fixture.nativeElement as HTMLElement).querySelector('img.preview');
    expect(preview?.getAttribute('src')).toBe(octopusPicture);
  });

  it('clears the earlier picture when the new lookup has none', () => {
    const { form } = setup(shoebill({ imageUrl: catPicture }), shoebill({ imageUrl: null }));
    lookUp(form, 'cat');
    lookUp(form, 'blue-ringed octopus');
    const image = form.imageRows.at(0);
    expect(image.get('url')?.value).toBe('');
    expect(image.get('attribution')?.value).toBe('');
    expect(image.get('sourcePageUrl')?.value).toBe('');
    expect(image.get('licenseName')?.value).toBe('');
    expect(image.get('licenseUrl')?.value).toBe('');
  });

  it('keeps a picture the user entered', () => {
    const own = 'https://upload.wikimedia.org/wikipedia/commons/c/c3/Own.jpg';
    const { form } = setup(
      shoebill({ imageUrl: catPicture }),
      shoebill({ imageUrl: octopusPicture }),
    );
    const image = form.imageRows.at(0);
    image.get('url')?.setValue(own);
    image.get('attribution')?.setValue('My credit');
    image.get('sourcePageUrl')?.setValue('https://example.com/own');
    image.get('licenseName')?.setValue('My licence');
    image.get('licenseUrl')?.setValue('https://example.com/licence');
    lookUp(form, 'cat');
    expect(image.get('url')?.value).toBe(own);
    expect(image.get('attribution')?.value).toBe('My credit');
    expect(image.get('sourcePageUrl')?.value).toBe('https://example.com/own');
    expect(image.get('licenseName')?.value).toBe('My licence');
    expect(image.get('licenseUrl')?.value).toBe('https://example.com/licence');
    lookUp(form, 'blue-ringed octopus');
    expect(image.get('url')?.value).toBe(own);
    expect(image.get('attribution')?.value).toBe('My credit');
    expect(image.get('sourcePageUrl')?.value).toBe('https://example.com/own');
    expect(image.get('licenseName')?.value).toBe('My licence');
    expect(image.get('licenseUrl')?.value).toBe('https://example.com/licence');
  });

  it('clears values left over from the earlier lookup', () => {
    const { form } = setup(
      shoebill({
        commonName: 'Cat',
        lifespanMonthsMin: 144,
        lifespanMonthsMax: 180,
      }),
      shoebill({
        commonName: 'Blue-ringed octopus',
        lifespanMonthsMin: null,
        lifespanMonthsMax: null,
      }),
    );
    lookUp(form, 'cat');
    lookUp(form, 'blue-ringed octopus');
    expect(form.form.controls.lifespanMin.value).toBeNull();
    expect(form.form.controls.lifespanMax.value).toBeNull();
    expect(form.form.controls.rangeRegion.value).toBe('');
  });

  it('keeps a value the user changed after the earlier lookup', () => {
    const { form } = setup(
      shoebill({ lifespanMonthsMax: 180 }),
      shoebill({ lifespanMonthsMax: null }),
    );
    lookUp(form, 'cat');
    form.form.controls.rangeRegion.setValue('Indo-Pacific');
    form.form.controls.lifespanMax.setValue(2);
    lookUp(form, 'blue-ringed octopus');
    expect(form.form.controls.rangeRegion.value).toBe('Indo-Pacific');
    expect(form.form.controls.lifespanMax.value).toBe(2);
  });
});

describe('AnimalForm lookup rate limit', () => {
  function setup(error: HttpErrorResponse) {
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter(testRoutes),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            importFromWikipedia: vi.fn(() => throwError(() => error)),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.detectChanges();
    return fixture;
  }

  it('shows a short inline message after too many lookups', () => {
    const fixture = setup(new HttpErrorResponse({ status: 429, error: 'Too many requests.' }));
    const form = fixture.componentInstance;
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();

    expect(form.importError()).toBe('Too many lookups. Try again in a minute.');
    expect(form.importing()).toBe(false);
    const message = (fixture.nativeElement as HTMLElement).querySelector('.field-error');
    expect(message?.textContent?.trim()).toBe('Too many lookups. Try again in a minute.');
  });

  it('uses a short server wait when one is given', () => {
    const fixture = setup(
      new HttpErrorResponse({
        status: 429,
        headers: new HttpHeaders({ 'Retry-After': '20' }),
      }),
    );
    const form = fixture.componentInstance;
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();

    expect(form.importError()).toBe('Too many lookups. Try again in 20 seconds.');
  });

  it('still shows the server message for other lookup errors', () => {
    const fixture = setup(
      new HttpErrorResponse({ status: 400, error: "That isn't a Wikipedia article link." }),
    );
    const form = fixture.componentInstance;
    form.wikiUrl.set('https://example.org');
    form.importFromWikipedia();

    expect(form.importError()).toBe("That isn't a Wikipedia article link.");
  });

  it('shows problem details when a lookup fails without a plain-text body', () => {
    const fixture = setup(
      new HttpErrorResponse({
        status: 404,
        error: { detail: 'No Wikipedia article matched that name.' },
      }),
    );
    const form = fixture.componentInstance;
    form.wikiUrl.set('Unknown animal');
    form.importFromWikipedia();

    expect(form.importError()).toBe('No Wikipedia article matched that name.');
    expect(form.importing()).toBe(false);
  });

  it('falls back to a generic lookup error when the API gives no reason', () => {
    const fixture = setup(new HttpErrorResponse({ status: 500, error: { title: 'Lookup failed' } }));
    const form = fixture.componentInstance;
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();

    expect(form.importError()).toBe('Could not load that Wikipedia page.');
    expect(form.importing()).toBe(false);
  });
});

describe('AnimalForm lookup', () => {
  const boxerCrab = {
    ...emptyMeasurements,
    id: 1,
    commonName: 'Boxer Crab',
    scientificName: 'Lybia tessellata',
  } as unknown as Animal;
  const boxerCrabPicture =
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Lybia_tessellata.jpg/1280px-Lybia_tessellata.jpg';
  const hornwormPicture =
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Manduca_quinquemaculata_MHNT_CUT_2010_0_116_Schuylkill_Haven%2C_Schuylkill_Co._Penna_male_dorsal.jpg/1280px-Manduca_quinquemaculata_MHNT_CUT_2010_0_116_Schuylkill_Haven%2C_Schuylkill_Co._Penna_male_dorsal.jpg';

  function setup(...results: WikipediaImport[]) {
    const lookup = vi.fn();
    for (const result of results) lookup.mockReturnValueOnce(of(result));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter(testRoutes),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            importFromWikipedia: lookup,
            getById: vi.fn(() => of(boxerCrab)),
            getImages: vi.fn(() =>
              of([{ kind: 'unspecified', url: boxerCrabPicture, caption: 'Other' }]),
            ),
            getTranslation: vi.fn(() => throwError(() => ({ status: 404 }))),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(AnimalForm);
    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    return { fixture, form: fixture.componentInstance };
  }

  function lookUp(form: AnimalForm, query: string) {
    form.wikiUrl.set(query);
    form.importFromWikipedia();
  }

  it('replaces the saved picture when a different animal is filled in', () => {
    const { form } = setup(
      shoebill({ imageUrl: hornwormPicture, scientificName: 'Manduca sexta' }),
    );
    lookUp(form, 'hornworm');
    expect(form.imageRows.at(0).get('url')!.value).toBe(hornwormPicture);
  });

  it('keeps the saved picture when the same animal is filled in again', () => {
    const { form } = setup(
      shoebill({ imageUrl: hornwormPicture, scientificName: boxerCrab.scientificName }),
    );
    lookUp(form, 'boxer crab');
    expect(form.imageRows.at(0).get('url')!.value).toBe(boxerCrabPicture);
  });
});

describe('AnimalForm source warnings', () => {
  const lengthWarning = 'Length: AnAge says 50, kept 20 - 30';
  const weightWarning = 'Weight: EOL says 20 - 25, kept 5 - 8';

  function setup(...results: WikipediaImport[]) {
    const lookup = vi.fn();
    for (const result of results) lookup.mockReturnValueOnce(of(result));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter(testRoutes),
        {
          provide: AnimalService,
          useValue: { getAll: vi.fn(() => of([])), importFromWikipedia: lookup },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    function lookUp(query: string) {
      fixture.componentInstance.wikiUrl.set(query);
      fixture.componentInstance.importFromWikipedia();
      fixture.detectChanges();
    }
    function shownWarnings() {
      return Array.from(element.querySelectorAll('.import-warnings li')).map((item) =>
        item.textContent?.trim(),
      );
    }
    return { element, lookUp, shownWarnings };
  }

  it('shows each warning text from the lookup', () => {
    const { lookUp, shownWarnings } = setup(shoebill({ warnings: [lengthWarning, weightWarning] }));
    lookUp('Shoebill');
    expect(shownWarnings()).toEqual([lengthWarning, weightWarning]);
  });

  it('shows no warning list when the sources agree', () => {
    const { element, lookUp } = setup(shoebill());
    lookUp('Shoebill');
    expect(element.querySelector('.import-warnings')).toBeNull();
  });

  it('clears old warnings when the next lookup has none', () => {
    const { element, lookUp } = setup(shoebill({ warnings: [lengthWarning] }), shoebill());
    lookUp('Shoebill');
    lookUp('Shoebill');
    expect(element.querySelector('.import-warnings')).toBeNull();
  });

  it('replaces old warnings with the new ones', () => {
    const { lookUp, shownWarnings } = setup(
      shoebill({ warnings: [lengthWarning] }),
      shoebill({ warnings: [weightWarning] }),
    );
    lookUp('Shoebill');
    lookUp('Shoebill');
    expect(shownWarnings()).toEqual([weightWarning]);
  });
});

describe('AnimalForm status fields', () => {
  const dog = {
    ...emptyMeasurements,
    id: 2,
    commonName: 'Dog',
    habitat: 'Forest',
    habitatTypes: ['forest'],
    rangeRegion: 'Worldwide',
    dangerLevel: null,
    activityPattern: null,
    skittishness: null,
    handlingOk: null,
    rangeKind: null,
    rangeAreas: [],
    iucnStatus: 'least concern',
  } as unknown as Animal;

  function setup(
    id?: string,
    role: 'tester' | 'admin' = 'tester',
    loadedAnimal: Animal = dog,
    importData: WikipediaImport = shoebill(),
    getEndemicPlaces?: () => Observable<string[]>,
  ) {
    const create = vi.fn((_payload: NewAnimal) => of(dog));
    const update = vi.fn((_id: number, _payload: NewAnimal) => of(dog));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(getEndemicPlaces),
        provideAdminRole(role),
        provideRouter([{ path: 'animals/:id', redirectTo: '/' }]),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            getById: vi.fn(() => of(loadedAnimal)),
            getImages: vi.fn(() => of([])),
            getTranslation: vi.fn(() => throwError(() => ({ status: 404 }))),
            importFromWikipedia: vi.fn(() => of(importData)),
            create,
            update,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    const form = fixture.componentInstance;
    const iucnSelect = (): HTMLSelectElement =>
      fixture.nativeElement.querySelector('select[formControlName="iucnStatus"]');
    return { fixture, form, create, update, iucnSelect };
  }

  function makeRangeSuggestion(overrides: Partial<RangeSuggestion> = {}): RangeSuggestion {
    return {
      sourceKind: 'dataset',
      datasetKey: 'mdd',
      label: 'Mammal Diversity Database',
      sourceUrl: 'https://www.mammaldiversity.org/',
      detail: 'A source range estimate.',
      countries: [
        'Country 1',
        'Country 2',
        'Country 3',
        'Country 4',
        'Country 5',
        'Country 6',
        'Country 7',
        'Country 8',
        'Country 9',
        'Country 10',
        'Country 11',
        'Country 12',
        'Country 13',
      ],
      countryCount: 13,
      areas: ['africa'],
      suggestedRangeKind: 'endemicTo',
      suggestedRangeRegion: 'Tanzania',
      warnings: ['Check this suggestion against the source map.'],
      attribution: {
        licenceName: 'CC BY 4.0',
        licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
        citation: 'MDD range data',
        nonCommercialOnly: false,
        supplementalSources: [
          {
            label: 'WoRMS',
            sourceUrl: 'https://www.marinespecies.org/',
            licenceName: 'CC0',
            licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
            citation: 'WoRMS taxonomy check',
          },
        ],
      },
      ...overrides,
    };
  }

  function clickUnknown(element: HTMLElement, kind: string): HTMLInputElement {
    const checkbox = element.querySelector<HTMLInputElement>(
      `[data-measurement="${kind}"] .unknown-fact input`,
    );
    if (!checkbox) throw new Error(`Missing ${kind} Unknown checkbox`);
    checkbox.click();
    return checkbox;
  }

  it('starts add forms with the four default rows and restores them for another animal', () => {
    const { fixture, form } = setup();
    const defaultRows = ['length', 'height', 'weight', 'lifespan'];

    expect(form.measurementRows()).toEqual(defaultRows);
    expect(
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('[data-measurement]'),
      ).map((row) => row.getAttribute('data-measurement')),
    ).toEqual(defaultRows);

    form.removeMeasurement('height');
    form.addAnother();

    expect(form.measurementRows()).toEqual(defaultRows);
  });

  it('keeps edit forms empty when the animal has no measured or unknown facts', () => {
    const { fixture, form } = setup('1');
    fixture.detectChanges();

    expect(form.measurementRows()).toEqual([]);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('[data-measurement]')).toHaveLength(
      0,
    );
  });

  it('orders the Add a fact menu and inserts re-added facts into their form positions', () => {
    const { fixture, form } = setup();
    const element = fixture.nativeElement as HTMLElement;
    form.form.controls.taxonomicClass.setValue('invertebrate');
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('[aria-label="Remove Length"]')?.click();
    element.querySelector<HTMLButtonElement>('[aria-label="Remove Height"]')?.click();
    fixture.detectChanges();

    element.querySelector<HTMLButtonElement>('.add-fact-button')?.click();
    fixture.detectChanges();
    expect(
      Array.from(element.querySelectorAll('#add-fact-menu button')).map((button) =>
        button.textContent?.trim(),
      ),
    ).toEqual(['Length', 'Height', 'Wingspan', 'Leg span']);

    element.querySelector<HTMLButtonElement>('#add-fact-menu button:nth-child(2)')?.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.add-fact-button')?.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('#add-fact-menu button:first-child')?.click();
    fixture.detectChanges();

    expect(form.measurementRows()).toEqual(['length', 'height', 'weight', 'lifespan']);
  });

  it('shows a non-blocking hint for empty defaults and saves them like removed rows', () => {
    const { fixture, form, create } = setup();
    const element = fixture.nativeElement as HTMLElement;
    const defaultRows = ['length', 'height', 'weight', 'lifespan'];

    for (const kind of defaultRows) {
      const row = element.querySelector(`[data-measurement="${kind}"]`);
      expect(row?.querySelector('.hint')?.textContent).toContain('Fill in, tick Unknown, or remove');
      expect(row?.querySelector('.field-error')).toBeNull();
      expect(row?.querySelector('[aria-invalid="true"]')).toBeNull();
    }

    makeFormValid(form);
    form.submit();
    expect(create).toHaveBeenCalledOnce();
    const emptyRowPayload = create.mock.calls[0]?.[0];

    for (const kind of defaultRows) form.removeMeasurement(kind as 'length' | 'height' | 'weight' | 'lifespan');
    form.submit();

    expect(create.mock.calls[1]?.[0]).toEqual(emptyRowPayload);
    expect(emptyRowPayload).toMatchObject({
      lengthMmMin: null,
      lengthMmMax: null,
      heightMmMin: null,
      heightMmMax: null,
      weightGramsMin: null,
      weightGramsMax: null,
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
      unknownFacts: [],
    });
  });

  it('does not count empty default measurement rows as fields needing fixing', async () => {
    const { fixture, form } = setup();
    const element = fixture.nativeElement as HTMLElement;
    form.submit();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelectorAll('.fact-row [aria-invalid="true"]')).toHaveLength(0);
    expect(form.invalidFieldCount()).toBe(
      element.querySelectorAll('form [aria-invalid="true"]').length,
    );
    expect(element.querySelector('.sticky-save-bar__validation')?.textContent).toContain(
      `${form.invalidFieldCount()} field`,
    );
  });

  it('starts every section open and preserves form values when toggled and reopened on invalid save', () => {
    const { fixture, form } = setup(undefined, 'admin');
    const element = fixture.nativeElement as HTMLElement;
    const expanded = (name: string) =>
      element.querySelector<HTMLButtonElement>(`[aria-controls="${name}-content"]`);

    expect(expanded('general-facts')?.getAttribute('aria-expanded')).toBe('true');
    expect(expanded('habitat-facts')?.getAttribute('aria-expanded')).toBe('true');
    expect(expanded('game-facts')?.getAttribute('aria-expanded')).toBe('true');
    expect(expanded('pictures')?.getAttribute('aria-expanded')).toBe('true');

    form.form.controls.commonName.setValue('Retained animal name');
    expanded('general-facts')!.click();
    fixture.detectChanges();
    expect(expanded('general-facts')?.getAttribute('aria-expanded')).toBe('false');
    expect(form.form.controls.commonName.value).toBe('Retained animal name');
    expect(element.querySelector('#general-facts-content')).toBeNull();
    expect(element.querySelector('#pictures-content')).not.toBeNull();

    expanded('game-facts')!.click();
    expanded('pictures')!.click();
    fixture.detectChanges();
    expect(expanded('game-facts')?.getAttribute('aria-expanded')).toBe('false');
    expect(expanded('pictures')?.getAttribute('aria-expanded')).toBe('false');
    form.submit();
    fixture.detectChanges();
    expect(expanded('general-facts')?.getAttribute('aria-expanded')).toBe('true');
    expect(expanded('game-facts')?.getAttribute('aria-expanded')).toBe('true');
    expect(expanded('pictures')?.getAttribute('aria-expanded')).toBe('true');
    expect(form.form.controls.commonName.value).toBe('Retained animal name');

    expanded('pictures')!.click();
    fixture.detectChanges();
    form.addAnother();
    fixture.detectChanges();
    expect(expanded('pictures')?.getAttribute('aria-expanded')).toBe('true');
    expect(form.form.controls.commonName.value).toBe('');
  });

  it('starts every section open when editing an existing animal', async () => {
    const { fixture } = setup('1', 'admin');
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    for (const section of ['general-facts', 'game-facts', 'habitat-facts', 'pictures']) {
      expect(
        element
          .querySelector<HTMLButtonElement>(`[aria-controls="${section}-content"]`)
          ?.getAttribute('aria-expanded'),
      ).toBe('true');
    }
  });

  function fillRequiredFields(form: AnimalForm): void {
    form.form.patchValue({
      commonName: 'Dog',
      iucnStatus: 'least concern',
      taxonomicClass: 'mammal',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });
  }

  it.each([
    ['Add', undefined],
    ['Edit', '2'],
  ])('shows the server duplicate-name message and keeps entered data on %s', (_, id) => {
    const { fixture, form, create, update } = setup(id);
    const message = 'An animal with this scientific name already exists.';
    const duplicateResponse = () =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: message,
            statusText: 'Conflict',
          }),
      );
    if (id) update.mockImplementationOnce(duplicateResponse);
    else create.mockImplementationOnce(duplicateResponse);

    form.form.patchValue({ scientificName: 'Canis lupus', profile: 'Entered profile text.' });
    fillRequiredFields(form);
    form.submit();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(form.form.controls.commonName.value).toBe('Dog');
    expect(form.form.controls.scientificName.value).toBe('Canis lupus');
    expect(form.form.controls.profile.value).toBe('Entered profile text.');
    expect(form.saving()).toBe(false);
    expect(form.error()).toBe(message);
    expect(element.querySelector('#scientific-name-conflict')?.textContent?.trim()).toBe(message);
    expect(element.querySelector('form > .field-error')?.textContent?.trim()).toBe(message);
    expect(element.textContent).not.toContain('Could not save animal');

    const saveButton = element.querySelector<HTMLButtonElement>('.sticky-save-bar button[type="submit"]')!;
    expect(saveButton.disabled).toBe(false);
    form.form.controls.scientificName.setValue('Canis latrans');
    fixture.detectChanges();
    expect(form.error()).toBe('');
    expect(element.querySelector('#scientific-name-conflict')).toBeNull();

    saveButton.click();
    fixture.detectChanges();
    expect(id ? update : create).toHaveBeenCalledTimes(2);
  });

  it('does not render a domestication field or lock IUCN status', () => {
    const { fixture, form, iucnSelect } = setup();
    form.form.controls.iucnStatus.setValue('vulnerable');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Domesticated');
    expect(form.form.controls.iucnStatus.value).toBe('vulnerable');
    expect(iucnSelect().disabled).toBe(false);
  });

  it('renders the admin form groups in general, game, habitat, pictures order', () => {
    const { fixture } = setup(undefined, 'admin');
    const element = fixture.nativeElement as HTMLElement;
    const legends = Array.from(
      element.querySelectorAll('fieldset.form-section > legend > span:first-child'),
    ).map((legend) => legend.textContent?.trim());

    expect(legends).toEqual(['General facts', 'Game facts', 'Habitat facts', 'Pictures']);
  });

  it('renders range areas beside range text without country controls', () => {
    const { fixture } = setup(undefined, 'admin');
    const element = fixture.nativeElement as HTMLElement;
    const habitatFacts = element.querySelector('.habitat-facts');
    const gameFacts = element.querySelector('.game-facts');

    expect(habitatFacts?.querySelector('.range-area-picker')).not.toBeNull();
    expect(gameFacts?.querySelector('.range-area-picker')).toBeNull();
    expect(habitatFacts?.querySelector('#range-country-search')).toBeNull();
    expect(habitatFacts?.querySelector('.selected-range-countries')).toBeNull();
    expect(gameFacts?.textContent).not.toContain('Countries');
    expect(gameFacts?.textContent).not.toContain('Search countries');
  });

  it('shows testers suggestions and expandable countries without filling range fields', () => {
    const rangeSuggestion = makeRangeSuggestion();
    const { fixture, form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({
        rangeSuggestion,
        rangeSourcesTried: [{ source: 'mdd', outcome: 'found', reason: null }],
      }),
    );
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.range-suggestion-panel')).toBeNull();
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();

    expect(form.form.controls.rangeRegion.value).toBe('');
    expect(form.selectedRangeAreas()).toEqual([]);
    expect(element.querySelector('.habitat-facts .range-area-picker')).not.toBeNull();
    expect(element.querySelector('.game-facts')).toBeNull();
    expect(element.querySelector('.range-suggestion-panel')?.textContent).toContain(
      'Mammal Diversity Database',
    );
    expect(element.querySelector('.range-suggestion-panel')?.textContent).toContain('CC BY 4.0');
    expect(element.querySelector('.range-suggestion-panel')?.textContent).toContain(
      'MDD (found)',
    );
    const sourceLink = element.querySelector<HTMLAnchorElement>('.range-suggestion-source a')!;
    expect(sourceLink.href).toBe('https://www.mammaldiversity.org/');
    expect(sourceLink.target).toBe('_blank');
    expect(sourceLink.rel).toBe('noopener noreferrer');
    expect(
      element.querySelector<HTMLAnchorElement>('.range-suggestion-attribution a')?.href,
    ).toBe('https://creativecommons.org/licenses/by/4.0/');
    expect(element.querySelector('.range-suggestion-areas')?.textContent).toContain('Africa');
    expect(element.querySelector('.range-suggestion-warning')?.textContent).toContain(
      'Check this suggestion against the source map.',
    );
    expect(element.querySelector('.range-suggestion-attribution')?.textContent).toContain(
      'MDD range data',
    );
    expect(element.querySelector('.range-suggestion-attribution')?.textContent).toContain('WoRMS');
    expect(element.querySelectorAll('.range-suggestion-countries li')).toHaveLength(12);

    element.querySelector<HTMLButtonElement>('.range-suggestion-country-toggle')?.click();
    fixture.detectChanges();
    expect(element.querySelectorAll('.range-suggestion-countries li')).toHaveLength(13);

    expect(form.rangeSuggestionConfirmOpen()).toBe(false);
    form.requestUseRangeSuggestion();
    fixture.detectChanges();
    expect(form.form.controls.rangeRegion.value).toBe('Tanzania');
    expect(form.rangeKind()).toBe('endemicTo');
    expect(form.selectedRangeAreas()).toEqual(['africa']);
    expect(element.querySelector('.range-suggestion-panel')).not.toBeNull();
    expect(element.textContent).toContain('Suggestion used. Edit the range if you like.');
  });

  it('keeps range suggestion labels visible without linking unsafe source or licence URLs', () => {
    const rangeSuggestion = makeRangeSuggestion({
      sourceUrl: 'javascript:alert(1)',
      attribution: {
        licenceName: 'CC BY 4.0',
        licenceUrl: 'javascript:alert(1)',
        citation: 'MDD range data',
        nonCommercialOnly: false,
        supplementalSources: [
          {
            label: 'WoRMS',
            sourceUrl: 'not-a-url',
            licenceName: 'CC0',
            licenceUrl: 'javascript:alert(1)',
            citation: 'WoRMS taxonomy check',
          },
        ],
      },
    });
    const { fixture, form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({ rangeSuggestion }),
    );
    const element = fixture.nativeElement as HTMLElement;
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();

    const panel = element.querySelector('.range-suggestion-panel')!;
    expect(panel.textContent).toContain('Mammal Diversity Database');
    expect(panel.textContent).toContain('CC BY 4.0');
    expect(panel.textContent).toContain('WoRMS');
    expect(panel.querySelector('.range-suggestion-source a')).toBeNull();
    expect(panel.querySelector('.range-suggestion-attribution a')).toBeNull();
    expect(Array.from(panel.querySelectorAll('a')).map((link) => link.getAttribute('href'))).toEqual(
      [],
    );
  });

  it('still links an http range suggestion source', () => {
    const rangeSuggestion = makeRangeSuggestion({
      sourceUrl: 'http://www.mammaldiversity.org/',
    });
    const { fixture, form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({ rangeSuggestion }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
        '.range-suggestion-source a',
      )?.href,
    ).toBe('http://www.mammaldiversity.org/');
  });

  it('does not show the panel when the import has no range suggestion', () => {
    const { fixture, form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({ rangeSourcesTried: [{ source: 'iucn', outcome: 'nothing', reason: null }] }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.range-suggestion-panel')).toBeNull();
  });

  it('dismisses the suggestion without changing range fields', () => {
    const { fixture, form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({ rangeSuggestion: makeRangeSuggestion() }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    element.querySelector<HTMLButtonElement>('.range-suggestion-heading button')?.click();
    fixture.detectChanges();

    expect(element.querySelector('.range-suggestion-panel')).toBeNull();
    expect(form.form.controls.rangeRegion.value).toBe('');
    expect(form.selectedRangeAreas()).toEqual([]);
  });

  it('shows the range suggestion again after a later Wikipedia import', () => {
    const { fixture, form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({ rangeSuggestion: makeRangeSuggestion() }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    element.querySelector<HTMLButtonElement>('.range-suggestion-heading button')?.click();
    fixture.detectChanges();
    expect(element.querySelector('.range-suggestion-panel')).toBeNull();

    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();

    expect(element.querySelector('.range-suggestion-panel')).not.toBeNull();
    expect(form.form.controls.rangeRegion.value).toBe('');
    expect(form.selectedRangeAreas()).toEqual([]);
  });

  it('lists every tried range source and outcome on the suggestion panel', () => {
    const { fixture, form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({
        rangeSuggestion: makeRangeSuggestion(),
        rangeSourcesTried: [
          { source: 'fishbase_range', outcome: 'skipped', reason: null },
          { source: 'sealifebase_range', outcome: 'unavailable', reason: null },
          { source: 'gbif', outcome: 'found', reason: null },
          { source: 'worms', outcome: 'not_applicable', reason: null },
          { source: 'amphibiaweb', outcome: 'nothing', reason: null },
        ],
      }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.range-suggestion-tried')?.textContent,
    ).toContain(
      'FishBase (skipped), SeaLifeBase (not available), GBIF (found), WoRMS (not applicable), AmphibiaWeb (nothing)',
    );
  });

  it('hides range suggestions from ordinary users', () => {
    const { fixture, form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({ rangeSuggestion: makeRangeSuggestion() }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    TestBed.inject(AdminKeyService).role.set('none');
    fixture.detectChanges();

    expect(form.canUseRangeSuggestions()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).querySelector('.range-suggestion-panel')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('.range-area-picker')).toBeNull();
  });

  it('asks before replacing entered range text and areas', () => {
    const { form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({
        rangeSuggestion: makeRangeSuggestion({
          suggestedRangeKind: 'foundIn',
          suggestedRangeRegion: 'Madagascar',
        }),
      }),
    );
    form.form.controls.rangeRegion.setValue('Existing range');
    form.form.controls.rangeKind.setValue('endemicTo');
    form.selectedRangeAreas.set(['asia']);
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    form.requestUseRangeSuggestion();

    expect(form.rangeSuggestionConfirmOpen()).toBe(true);
    form.cancelRangeSuggestion();
    expect(form.form.controls.rangeRegion.value).toBe('Existing range');
    expect(form.rangeKind()).toBe('endemicTo');
    expect(form.selectedRangeAreas()).toEqual(['asia']);

    form.requestUseRangeSuggestion();
    form.confirmRangeSuggestion();
    expect(form.form.controls.rangeRegion.value).toBe('Madagascar');
    expect(form.rangeKind()).toBe('foundIn');
    expect(form.selectedRangeAreas()).toEqual(['africa']);
  });

  it('leaves range text untouched when the suggestion has no displayable region', () => {
    const { fixture, form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({
        rangeSuggestion: makeRangeSuggestion({
          suggestedRangeKind: 'foundIn',
          suggestedRangeRegion: null,
        }),
      }),
    );
    const existingText = ' Existing range ';
    form.form.controls.rangeRegion.setValue(existingText);
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    form.requestUseRangeSuggestion();
    fixture.detectChanges();

    expect(form.form.controls.rangeRegion.value).toBe(existingText);
    expect(form.selectedRangeAreas()).toEqual(['africa']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'This range has 13 countries, so write the range text yourself.',
    );
  });

  it('applies the suggested text and clears areas when no area ids are supplied', () => {
    const { fixture, form, create } = setup(
      undefined,
      'tester',
      dog,
      shoebill({
        rangeSuggestion: makeRangeSuggestion({
          areas: [],
          suggestedRangeKind: 'endemicTo',
          suggestedRangeRegion: 'Madagascar',
        }),
      }),
    );
    const existingText = 'Existing range';
    form.form.controls.rangeRegion.setValue(existingText);
    form.form.controls.rangeKind.setValue('foundIn');
    form.selectedRangeAreas.set(['asia']);
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    form.requestUseRangeSuggestion();
    expect(form.rangeSuggestionConfirmOpen()).toBe(true);
    form.confirmRangeSuggestion();
    fixture.detectChanges();

    expect(form.rangeKind()).toBe('endemicTo');
    expect(form.form.controls.rangeRegion.value).toBe('Madagascar');
    expect(form.selectedRangeAreas()).toEqual([]);
    expect(form.rangeSuggestionNeedsManualRegion()).toBe(false);

    makeFormValid(form);
    expect(form.form.valid).toBe(true);
    form.submit();
    for (let attempt = 0; form.review() && attempt < 10; attempt++) form.answerYes();
    expect(create.mock.calls[0]?.[0].factSources).toEqual([
      expect.objectContaining({
        fact: 'range',
        sourceKind: 'dataset',
        datasetKey: 'mdd',
        label: 'Mammal Diversity Database',
      }),
    ]);
  });

  it('does not send a range source when the applied range is empty', () => {
    const { form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({
        rangeSuggestion: makeRangeSuggestion({
          areas: [],
          suggestedRangeKind: 'foundIn',
          suggestedRangeRegion: null,
        }),
      }),
    );
    const emptyAnimal = {
      rangeRegion: null,
      rangeKind: 'foundIn',
      rangeAreas: [],
    } as unknown as NewAnimal;
    const factSourcesForSave = (
      form as unknown as {
        factSourcesForSave: (animal: NewAnimal) => NewAnimal['factSources'];
      }
    ).factSourcesForSave.bind(form);

    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    expect(factSourcesForSave(emptyAnimal)).toBeUndefined();

    form.requestUseRangeSuggestion();
    expect(factSourcesForSave(emptyAnimal)).toBeUndefined();
  });

  it('saves an applied range source and retains existing measurement sources on edit', () => {
    const loadedAnimal = {
      ...dog,
      lengthMmMin: 1200,
      rangeRegion: 'Saved range',
      rangeKind: 'foundIn',
      rangeAreas: ['asia'],
      factSources: [
        { fact: 'length', sourceKind: 'manual', label: 'Length measurement' },
        { fact: 'range', sourceKind: 'iucn', label: 'Old range source' },
      ],
    } as Animal;
    const { form, update } = setup(
      '2',
      'tester',
      loadedAnimal,
      shoebill({ rangeSuggestion: makeRangeSuggestion({ suggestedRangeKind: 'foundIn' }) }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    form.requestUseRangeSuggestion();
    expect(form.rangeSuggestionConfirmOpen()).toBe(true);
    form.confirmRangeSuggestion();
    makeFormValid(form);
    form.submit();

    const payload = update.mock.calls[0]?.[1];
    expect(payload?.rangeAreas).toEqual(['africa']);
    expect(payload?.factSources).toHaveLength(2);
    expect(payload?.factSources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ fact: 'length', label: 'Length measurement' }),
        expect.objectContaining({
          fact: 'range',
          sourceKind: 'dataset',
          datasetKey: 'mdd',
          label: 'Mammal Diversity Database',
          sourceUrl: 'https://www.mammaldiversity.org/',
          detail: 'A source range estimate.',
        }),
      ]),
    );
  });

  it('omits factSources entirely when the range changes after applying a suggestion', () => {
    const loadedAnimal = {
      ...dog,
      lengthMmMin: 1200,
      rangeRegion: 'Saved range',
      rangeKind: 'foundIn',
      rangeAreas: ['asia'],
      factSources: [{ fact: 'length', sourceKind: 'manual', label: 'Length measurement' }],
    } as Animal;
    const { form, update } = setup(
      '2',
      'tester',
      loadedAnimal,
      shoebill({ rangeSuggestion: makeRangeSuggestion({ suggestedRangeKind: 'foundIn' }) }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    form.requestUseRangeSuggestion();
    form.confirmRangeSuggestion();
    form.form.controls.rangeRegion.setValue('Manually changed range');
    makeFormValid(form);
    form.submit();

    expect(update.mock.calls[0]?.[1]).not.toHaveProperty('factSources');
  });

  it('omits factSources when a dataset suggestion has no dataset key', () => {
    const { form, create } = setup(
      undefined,
      'tester',
      dog,
      shoebill({
        rangeSuggestion: makeRangeSuggestion({
          datasetKey: null,
          suggestedRangeKind: 'foundIn',
          suggestedRangeRegion: 'Central Africa',
        }),
      }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    form.requestUseRangeSuggestion();
    makeFormValid(form);
    form.submit();
    for (let attempt = 0; form.review() && attempt < 10; attempt++) form.answerYes();

    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls[0]?.[0]).not.toHaveProperty('factSources');
    expect(create.mock.calls[0]?.[0].rangeAreas).toEqual(['africa']);
  });

  it('keeps only known range-area ids from a Wikipedia suggestion', () => {
    const { form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({
        rangeSuggestion: makeRangeSuggestion({
          areas: ['africa', 'not-a-real-area', 'africa', 'oceania'],
          suggestedRangeKind: 'foundIn',
          suggestedRangeRegion: 'Central Africa',
        }),
      }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    form.requestUseRangeSuggestion();

    expect(form.selectedRangeAreas()).toEqual(['africa']);
  });

  it('keeps only Worldwide when a suggestion includes Worldwide and regional areas', () => {
    const { form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({
        rangeSuggestion: makeRangeSuggestion({
          areas: ['africa', 'worldwide', 'asia'],
          suggestedRangeKind: 'foundIn',
          suggestedRangeRegion: 'Worldwide',
        }),
      }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    form.requestUseRangeSuggestion();

    expect(form.selectedRangeAreas()).toEqual(['worldwide']);
  });

  it('keeps only the first allowed number of suggested range areas', () => {
    const { form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({
        rangeSuggestion: makeRangeSuggestion({
          areas: [
            'africa',
            'antarctica',
            'asia',
            'southeast asia',
            'europe',
            'north america',
            'south america',
            'australia',
            'new zealand',
            'new guinea',
            'pacific islands',
            'atlantic ocean',
            'pacific ocean',
          ],
          suggestedRangeKind: 'foundIn',
          suggestedRangeRegion: 'Several regions',
        }),
      }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    form.requestUseRangeSuggestion();

    expect(form.selectedRangeAreas()).toEqual([
      'africa',
      'antarctica',
      'asia',
      'southeast asia',
      'europe',
      'north america',
      'south america',
      'australia',
      'new zealand',
      'new guinea',
      'pacific islands',
      'atlantic ocean',
    ]);
  });

  it('does not include a domestication value in the create payload', () => {
    const { form, create } = setup();
    form.form.patchValue({
      commonName: 'Dog',
      iucnStatus: 'least concern',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });
    form.submit();
    expect(create).toHaveBeenCalledOnce();
    const payload = create.mock.calls[0]?.[0];
    expect(payload).not.toHaveProperty('isDomesticated');
    expect(payload).not.toHaveProperty('rangeAreas');
    expect(payload).not.toHaveProperty('rangeCountries');
    expect(payload?.unknownFacts).toEqual([]);
  });

  it('requires game range for a new admin entry and keeps Worldwide exclusive', () => {
    const { fixture, form, create } = setup(undefined, 'admin');
    fixture.detectChanges();
    form.form.patchValue({
      commonName: 'Dog',
      iucnStatus: 'least concern',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });

    form.submit();
    fixture.detectChanges();
    expect(create).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'Choose at least one continent or ocean, or Worldwide.',
    );

    form.toggleRangeArea('africa');
    form.toggleRangeArea('worldwide');
    expect(form.selectedRangeAreas()).toEqual(['worldwide']);
    form.toggleRangeArea('africa');
    expect(form.selectedRangeAreas()).toEqual(['africa']);
    form.submit();

    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls[0]?.[0]).toMatchObject({ rangeAreas: ['africa'] });
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      dangerLevel: null,
      activityPattern: null,
      skittishness: null,
      handlingOk: null,
    });
    expect(create.mock.calls[0]?.[0]).not.toHaveProperty('rangeCountries');
  });

  it('allows an admin to update an animal with no existing game range', () => {
    const { fixture, form, update } = setup('2', 'admin');
    fixture.detectChanges();

    expect(form.selectedRangeAreas()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('No game range yet.');
    form.submit();

    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0]?.[1]).toMatchObject({ rangeAreas: [] });
    expect(update.mock.calls[0]?.[1]).not.toHaveProperty('rangeCountries');
  });

  it('keeps an unknown mark when clearing a populated maximum on create', () => {
    const { fixture, form, create } = setup();
    const element = fixture.nativeElement as HTMLElement;
    form.form.controls.lifespanMax.setValue(35.7);
    fixture.detectChanges();

    const checkbox = clickUnknown(element, 'lifespan');
    fixture.detectChanges();
    const inputs = element.querySelectorAll<HTMLInputElement>(
      '[data-measurement="lifespan"] .fact-measurements input',
    );
    expect(form.unknownFacts().has('lifespan')).toBe(true);
    expect(checkbox.checked).toBe(true);
    expect(Array.from(inputs).map((input) => input.disabled)).toEqual([true, true]);

    makeFormValid(form);
    form.submit();

    expect(create.mock.calls[0]?.[0]).toMatchObject({
      unknownFacts: ['lifespan'],
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
    });
  });

  it('keeps an unknown mark when clearing populated minimum and maximum values on create', () => {
    const { fixture, form, create } = setup();
    const element = fixture.nativeElement as HTMLElement;
    form.form.patchValue({ lifespanMin: 5, lifespanMax: 35.7 });
    fixture.detectChanges();

    const checkbox = clickUnknown(element, 'lifespan');
    fixture.detectChanges();
    expect(form.unknownFacts().has('lifespan')).toBe(true);
    expect(checkbox.checked).toBe(true);
    expect(form.form.controls.lifespanMin.disabled).toBe(true);
    expect(form.form.controls.lifespanMax.disabled).toBe(true);

    fillRequiredFields(form);
    form.submit();

    expect(create.mock.calls[0]?.[0]).toMatchObject({
      unknownFacts: ['lifespan'],
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
    });
  });

  it('keeps an unknown mark when clearing a populated minimum on create', () => {
    const { fixture, form, create } = setup();
    const element = fixture.nativeElement as HTMLElement;
    form.form.controls.lifespanMin.setValue(5);
    fixture.detectChanges();

    const checkbox = clickUnknown(element, 'lifespan');
    fixture.detectChanges();
    expect(form.unknownFacts().has('lifespan')).toBe(true);
    expect(checkbox.checked).toBe(true);

    fillRequiredFields(form);
    form.submit();

    expect(create.mock.calls[0]?.[0]).toMatchObject({ unknownFacts: ['lifespan'] });
  });

  it('keeps an imported measurement unknown when the user marks it unknown', () => {
    const { fixture, form, create } = setup(
      undefined,
      'tester',
      dog,
      shoebill({ lifespanMonthsMax: 428.4 }),
    );
    const element = fixture.nativeElement as HTMLElement;
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();
    expect(form.form.controls.lifespanMax.value).not.toBeNull();

    const checkbox = clickUnknown(element, 'lifespan');
    fixture.detectChanges();
    expect(form.unknownFacts().has('lifespan')).toBe(true);
    expect(checkbox.checked).toBe(true);

    makeFormValid(form);
    form.submit();

    expect(create.mock.calls[0]?.[0]).toMatchObject({
      unknownFacts: ['lifespan'],
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
    });
  });

  it('updates an animal with a populated measurement marked unknown', () => {
    const loadedAnimal = {
      ...dog,
      lifespanMonthsMax: 428.4,
      unknownFacts: [],
    } as Animal;
    const { fixture, form, update } = setup('2', 'tester', loadedAnimal);
    const element = fixture.nativeElement as HTMLElement;
    const checkbox = clickUnknown(element, 'lifespan');
    fixture.detectChanges();

    expect(form.unknownFacts().has('lifespan')).toBe(true);
    expect(checkbox.checked).toBe(true);
    expect(form.form.controls.lifespanMin.disabled).toBe(true);
    expect(form.form.controls.lifespanMax.disabled).toBe(true);
    form.submit();

    expect(update.mock.calls[0]?.[1]).toMatchObject({
      unknownFacts: ['lifespan'],
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
    });
  });

  it('shows a saved unknown measurement as checked and preserves it on update', () => {
    const loadedAnimal = { ...dog, unknownFacts: ['lifespan'] } as Animal;
    const { fixture, form, update } = setup('2', 'tester', loadedAnimal);
    const element = fixture.nativeElement as HTMLElement;
    const checkbox = element.querySelector<HTMLInputElement>(
      '[data-measurement="lifespan"] .unknown-fact input',
    );
    expect(checkbox?.checked).toBe(true);
    expect(form.form.controls.lifespanMin.disabled).toBe(true);
    expect(form.form.controls.lifespanMax.disabled).toBe(true);

    form.submit();

    expect(update.mock.calls[0]?.[1]).toMatchObject({ unknownFacts: ['lifespan'] });
  });

  it('clears Unknown when an import fills a previously unknown measurement', () => {
    const { fixture, form } = setup(
      undefined,
      'tester',
      dog,
      shoebill({ lifespanMonthsMax: 428.4 }),
    );
    const element = fixture.nativeElement as HTMLElement;
    form.addMeasurement('lifespan');
    fixture.detectChanges();
    const checkbox = clickUnknown(element, 'lifespan');
    fixture.detectChanges();
    expect(form.unknownFacts().has('lifespan')).toBe(true);

    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();
    fixture.detectChanges();

    expect(form.unknownFacts().has('lifespan')).toBe(false);
    expect(checkbox.checked).toBe(false);
    expect(form.form.controls.lifespanMax.enabled).toBe(true);
    expect(form.form.controls.lifespanMax.value).not.toBeNull();
  });

  it('clears Unknown when a measurement is removed and added again', () => {
    const { fixture, form, create } = setup();
    const element = fixture.nativeElement as HTMLElement;
    form.addMeasurement('lifespan');
    fixture.detectChanges();
    clickUnknown(element, 'lifespan');
    fixture.detectChanges();

    element.querySelector<HTMLButtonElement>('[aria-label="Remove Lifespan"]')?.click();
    fixture.detectChanges();
    form.addMeasurement('lifespan');
    fixture.detectChanges();

    const checkbox = element.querySelector<HTMLInputElement>(
      '[data-measurement="lifespan"] .unknown-fact input',
    );
    expect(checkbox?.checked).toBe(false);
    fillRequiredFields(form);
    form.submit();
    expect(create.mock.calls[0]?.[0]?.unknownFacts).not.toContain('lifespan');
  });

  it('shows measurement conflict errors returned by the API unchanged', () => {
    const { fixture, form, create } = setup();
    const message = "Lifespan can't have both a value and Unknown.";
    create.mockImplementation(() =>
      throwError(() => new HttpErrorResponse({ status: 400, error: { detail: message } })),
    );
    fillRequiredFields(form);
    form.submit();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(message);
  });

  it('stores an explicitly unknown empty measurement separately from an empty fact', () => {
    const { fixture, form, create } = setup();
    const element = fixture.nativeElement as HTMLElement;
    form.addMeasurement('length');
    fixture.detectChanges();
    const checkbox = clickUnknown(element, 'length');
    fixture.detectChanges();

    expect(form.unknownFacts().has('length')).toBe(true);
    expect(checkbox.checked).toBe(true);
    expect(form.form.controls.lengthMin.disabled).toBe(true);
    expect(form.form.controls.lengthMax.disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Unknown');
    fillRequiredFields(form);
    form.submit();

    const payload = create.mock.calls[0]?.[0];
    expect(payload?.unknownFacts).toEqual(['length']);
    expect(payload?.lengthMmMin).toBeNull();
    expect(payload?.lengthMmMax).toBeNull();

    form.addAnother();
    expect(form.measurementRows()).toEqual(['length', 'height', 'weight', 'lifespan']);
    expect(form.unknownFacts().size).toBe(0);
    expect(form.form.controls.lengthMin.enabled).toBe(true);
  });

  it('requires a new-photo focus point and updates it with pointer and keyboard input', () => {
    const { fixture, form, create } = setup();
    form.form.patchValue({
      commonName: 'Dog',
      iucnStatus: 'least concern',
      taxonomicClass: 'mammal',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });
    const image = form.imageRows.at(0);
    image.get('url')?.setValue('https://upload.wikimedia.org/wikipedia/commons/test.jpg');
    fixture.detectChanges();

    form.submit();
    fixture.detectChanges();
    expect(create).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Tap the photo to set its focus point.');

    const frame = fixture.nativeElement.querySelector('.preview-frame') as HTMLElement;
    const preview = frame.querySelector('img.preview') as HTMLImageElement;
    Object.defineProperty(preview, 'naturalWidth', { configurable: true, value: 200 });
    Object.defineProperty(preview, 'naturalHeight', { configurable: true, value: 100 });
    vi.spyOn(preview, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100));
    frame.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 140, clientY: 60 }));
    expect(image.get('focusX')?.value).toBe(70);
    expect(image.get('focusY')?.value).toBe(60);
    frame.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight', shiftKey: true }),
    );
    expect(image.get('focusX')?.value).toBe(71);

    form.submit();
    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls[0]?.[0].images[0]).toMatchObject({
      focusX: 71,
      focusY: 60,
      licenseName: null,
      licenseUrl: null,
    });
  });

  it('sets focus relative to the photo inside a letterboxed preview', () => {
    const { fixture, form } = setup();
    const image = form.imageRows.at(0);
    image.get('url')?.setValue('https://upload.wikimedia.org/wikipedia/commons/test.jpg');
    fixture.detectChanges();

    const frame = fixture.nativeElement.querySelector('.preview-frame') as HTMLElement;
    const preview = frame.querySelector('img.preview') as HTMLImageElement;
    Object.defineProperty(preview, 'naturalWidth', { configurable: true, value: 100 });
    Object.defineProperty(preview, 'naturalHeight', { configurable: true, value: 200 });
    vi.spyOn(preview, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 200, 100));
    frame.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 97.5, clientY: 45 }));

    expect(image.get('focusX')?.value).toBe(25);
    expect(image.get('focusY')?.value).toBe(25);
  });

  it('shows the API focus rejection on the new-photo row', () => {
    const { fixture, form, create } = setup();
    form.form.patchValue({
      commonName: 'Dog',
      iucnStatus: 'least concern',
      taxonomicClass: 'mammal',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });
    const image = form.imageRows.at(0);
    image.patchValue({
      url: 'https://upload.wikimedia.org/wikipedia/commons/test.jpg',
      focusX: 50,
      focusY: 50,
    });
    create.mockImplementation(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'Tap the photo to set its focus point.' },
          }),
      ),
    );

    form.submit();
    fixture.detectChanges();

    expect(form.photoFocusError(0)).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Tap the photo to set its focus point.');
  });

  it('blocks saving when only one typed focus coordinate is present', () => {
    const { fixture, form, create } = setup();
    form.form.patchValue({
      commonName: 'Dog',
      iucnStatus: 'least concern',
      taxonomicClass: 'mammal',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });
    const image = form.imageRows.at(0);
    image.patchValue({
      url: 'https://upload.wikimedia.org/wikipedia/commons/test.jpg',
      focusX: 50,
    });
    fixture.detectChanges();

    form.submit();
    fixture.detectChanges();

    expect(create).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'Enter both valid focus coordinates, or clear both.',
    );
  });

  it.each([50.5, 101, -1])('blocks saving when typed focus coordinates are %s', (focus) => {
    const { fixture, form, create } = setup();
    form.form.patchValue({
      commonName: 'Dog',
      iucnStatus: 'least concern',
      taxonomicClass: 'mammal',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });
    form.imageRows.at(0).patchValue({
      url: 'https://upload.wikimedia.org/wikipedia/commons/test.jpg',
      focusX: focus,
      focusY: focus,
    });
    fixture.detectChanges();

    form.submit();
    fixture.detectChanges();

    expect(create).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'Focus coordinates must be whole numbers from 0 to 100.',
    );
  });

  it('saves admin game facts using API tokens and boolean values', () => {
    const { fixture, form, create } = setup(undefined, 'admin');
    const element = fixture.nativeElement as HTMLElement;
    const gameFactSelects = element.querySelectorAll('.game-fact-fields select');
    const handlingOptions = Array.from(
      element.querySelector<HTMLSelectElement>('[formControlName="handlingOk"]')!.options,
    ).map((option) => [option.value, option.textContent?.trim()]);

    expect(gameFactSelects).toHaveLength(4);
    expect(Array.from(gameFactSelects).map((select) => (select as HTMLSelectElement).value)).toEqual([
      '',
      '',
      '',
      '',
    ]);
    expect(handlingOptions).toEqual([
      ['', 'Unknown'],
      ['true', 'Yes'],
      ['false', 'No'],
    ]);
    expect(element.querySelector('#game-facts-content')?.textContent).not.toMatch(
      /Countries|Endemic to/u,
    );

    form.form.patchValue({
      dangerLevel: 'Mild',
      activityPattern: 'Nocturnal',
      skittishness: 'High',
      handlingOk: 'false',
      rangeKind: 'endemicTo',
      rangeRegion: '  lord   howe island ',
    });
    form.toggleRangeArea('africa');
    makeFormValid(form);
    form.submit();

    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      dangerLevel: 'Mild',
      activityPattern: 'Nocturnal',
      skittishness: 'High',
      handlingOk: false,
      rangeKind: 'endemicTo',
      rangeRegion: 'Lord Howe Island',
    });
    expect(form.form.controls.rangeRegion.value).toBe('Lord Howe Island');
    expect(create.mock.calls[0]?.[0]).not.toHaveProperty('isEndemic');
    expect(create.mock.calls[0]?.[0]).not.toHaveProperty('endemicTo');
  });

  it('sends null when loaded game facts are changed back to Unknown', () => {
    const loadedAnimal = {
      ...dog,
      dangerLevel: 'Dangerous',
      activityPattern: 'Nocturnal',
      skittishness: 'High',
      handlingOk: true,
    } as Animal;
    const { form, update } = setup('2', 'admin', loadedAnimal);
    form.form.patchValue({
      dangerLevel: '',
      activityPattern: '',
      skittishness: '',
      handlingOk: '',
    });
    form.toggleRangeArea('africa');
    makeFormValid(form);
    form.submit();

    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0]?.[1]).toMatchObject({
      dangerLevel: null,
      activityPattern: null,
      skittishness: null,
      handlingOk: null,
    });
  });

  it('keeps game fields hidden and out of tester payloads', () => {
    const { fixture, form, create } = setup(undefined, 'tester');
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.game-fact-fields')).toBeNull();
    form.form.patchValue({ dangerLevel: 'Dangerous', handlingOk: 'true' });
    makeFormValid(form);
    form.submit();

    expect(create).toHaveBeenCalledOnce();
    const payload = create.mock.calls[0]?.[0];
    expect(payload?.rangeKind).toBe('foundIn');
    expect(payload).not.toHaveProperty('dangerLevel');
    expect(payload).not.toHaveProperty('activityPattern');
    expect(payload).not.toHaveProperty('skittishness');
    expect(payload).not.toHaveProperty('handlingOk');
    expect(payload).not.toHaveProperty('rangeAreas');
  });

  it('validates endemic range length and restores the normal range limit', () => {
    const { fixture, form } = setup(undefined, 'admin');
    const range = form.form.controls.rangeRegion;
    const textarea = fixture.nativeElement.querySelector(
      '#animal-range-region',
    ) as HTMLTextAreaElement;

    form.selectRangeKind('endemicTo');
    fixture.detectChanges();
    expect(textarea.maxLength).toBe(120);
    range.setValue('x'.repeat(121));
    expect(range.hasError('maxlength')).toBe(true);
    form.selectRangeKind('foundIn');
    fixture.detectChanges();
    expect(textarea.maxLength).toBe(255);
    expect(range.hasError('maxlength')).toBe(false);
  });

  it('offers accent-insensitive endemic suggestions and supports keyboard selection', () => {
    const { fixture, form } = setup(undefined, 'admin');
    const range = form.form.controls.rangeRegion;
    form.selectRangeKind('endemicTo');
    range.setValue('mada');
    fixture.detectChanges();
    expect(form.endemicPlaceSuggestions()).toEqual(['Madagascar']);
    range.setValue('MADAGASCAR');
    form.onRangeRegionInput();
    expect(form.endemicPlaceSuggestions()).toEqual([]);
    range.setValue('sao');
    form.onRangeRegionInput();
    fixture.detectChanges();

    expect(form.endemicPlaceSuggestions()).toEqual(['São Tomé']);
    const textarea = fixture.nativeElement.querySelector(
      '#animal-range-region',
    ) as HTMLTextAreaElement;
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();

    expect(range.value).toBe('São Tomé');
    expect(form.endemicPlaceSuggestions()).toEqual([]);
  });

  it('does not expose endemic suggestions to testers', () => {
    const { fixture, form } = setup(undefined, 'tester');
    form.selectRangeKind('endemicTo');
    form.form.controls.rangeRegion.setValue('sao');
    fixture.detectChanges();

    expect(form.endemicPlaceSuggestions()).toEqual([]);
    expect(
      fixture.nativeElement
        .querySelector('#animal-range-region')
        ?.getAttribute('role'),
    ).toBeNull();
  });

  it('keeps the range-kind controls labelled and switches by arrow keys without losing text', () => {
    const { fixture, form } = setup();
    const element = fixture.nativeElement as HTMLElement;
    const group = element.querySelector<HTMLElement>('[role="radiogroup"]')!;
    const radios = Array.from(group.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
    form.form.controls.rangeRegion.setValue('western coasts of Central and South America');

    expect(group.getAttribute('aria-label')).toBe('Range kind');
    expect(radios.map((radio) => radio.textContent?.trim())).toEqual(['Found in', 'Endemic to']);
    expect(form.rangeKind()).toBe('foundIn');
    expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual(['true', 'false']);

    radios[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();

    expect(form.rangeKind()).toBe('endemicTo');
    expect(form.form.controls.rangeRegion.value).toBe('western coasts of Central and South America');
    expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual(['false', 'true']);
  });

  it('loads game facts and selects Endemic to for an existing animal', async () => {
    const loadedAnimal = {
      ...dog,
      rangeKind: 'endemicTo',
      rangeRegion: 'Madagascar',
      dangerLevel: 'Mild',
      activityPattern: 'Nocturnal',
      skittishness: 'High',
      handlingOk: false,
    } as Animal;
    const { fixture, form } = setup('2', 'admin', loadedAnimal);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(form.rangeKind()).toBe('endemicTo');
    expect(form.form.controls.dangerLevel.value).toBe('Mild');
    expect(form.form.controls.activityPattern.value).toBe('Nocturnal');
    expect(form.form.controls.skittishness.value).toBe('High');
    expect(form.form.controls.handlingOk.value).toBe('false');
  });

  it('blocks a blank endemic range with the API validation text', () => {
    const { fixture, form, create } = setup(undefined, 'admin');
    form.form.patchValue({
      commonName: 'Test animal',
      iucnStatus: 'least concern',
      habitatTypes: ['forest'],
      rangeKind: 'endemicTo',
      rangeRegion: '',
    });
    form.toggleRangeArea('africa');

    form.submit();
    fixture.detectChanges();

    expect(create).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'Range / region is required when the range kind is endemic to.',
    );
  });

  it('leaves Found in range text unchanged when saving', () => {
    const originalRange = 'western coasts of Central and South America, including the Galápagos Islands';
    const { form, create } = setup();
    form.form.controls.rangeRegion.setValue(originalRange);
    makeFormValid(form);
    form.submit();

    expect(create.mock.calls[0]?.[0].rangeRegion).toBe(originalRange);
    expect(create.mock.calls[0]?.[0].rangeKind).toBe('foundIn');
  });

  it('normalizes endemic place suggestions to the API casing rules', () => {
    const { fixture, form } = setup(
      undefined,
      'admin',
      dog,
      shoebill(),
      () => of(['south africa, lesotho and eswatini']),
    );
    form.selectRangeKind('endemicTo');
    form.form.controls.rangeRegion.setValue('south africa');
    fixture.detectChanges();

    expect(form.endemicPlaceSuggestions()).toEqual(['South Africa, Lesotho and Eswatini']);
    form.selectEndemicPlace(form.endemicPlaceSuggestions()[0]);
    expect(form.form.controls.rangeRegion.value).toBe('South Africa, Lesotho and Eswatini');
  });

  it('falls back to a plain text input without an error banner when endemic places fail to load', () => {
    const { fixture, form, create } = setup(
      undefined,
      'admin',
      dog,
      shoebill(),
      () => throwError(() => new Error('unavailable')),
    );
    form.selectRangeKind('endemicTo');
    form.form.controls.rangeRegion.setValue('New Place');
    form.toggleRangeArea('africa');
    fixture.detectChanges();

    const range = fixture.nativeElement.querySelector('#animal-range-region') as HTMLTextAreaElement;
    expect(range.value).toBe('New Place');
    expect(range.getAttribute('role')).toBeNull();
    expect(form.endemicPlaceSuggestions()).toEqual([]);
    expect(form.formOptionsError()).toBe(false);
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();

    makeFormValid(form);
    form.submit();

    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls[0]?.[0].rangeRegion).toBe('New Place');
  });
});

describe('AnimalForm habitat types', () => {
  const okapi = {
    ...emptyMeasurements,
    id: 3,
    commonName: 'Okapi',
    habitatTypes: ['forest'],
  } as Animal;

  function setup(id?: string, loadedAnimal: Animal = okapi) {
    const create = vi.fn(() => of(okapi));
    const update = vi.fn(() => of(loadedAnimal));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter([{ path: 'animals/:id', redirectTo: '/' }]),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            getById: vi.fn(() => of(loadedAnimal)),
            getImages: vi.fn(() => of([])),
            getTranslation: vi.fn(() => throwError(() => ({ status: 404 }))),
            create,
            update,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    const form = fixture.componentInstance;
    const habitatCheckboxes = (): HTMLInputElement[] =>
      Array.from(fixture.nativeElement.querySelectorAll('.habitat-types input[type="checkbox"]'));
    return { fixture, form, create, update, habitatCheckboxes };
  }

  it('offers a checkbox for each allowed habitat type in order without an Unknown option', () => {
    const { habitatCheckboxes, fixture } = setup();
    const options = habitatCheckboxes().map((checkbox) => checkbox.value);
    expect(options).toEqual([
      'forest',
      'tropical rainforest',
      'grassland',
      'savanna',
      'desert',
      'mountains',
      'wetland',
      'freshwater',
      'ocean',
      'deep sea',
      'underground',
      'coral reef',
      'coast',
      'mangroves',
      'caves',
      'islands',
      'scrubland',
      'tundra',
      'urban',
    ]);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.habitat-types option[value=""]'),
    ).toBeNull();
  });

  it('requires at least one habitat type on a new animal', () => {
    const { form, create } = setup();
    expect(form.form.controls.habitatTypes.value).toEqual([]);
    form.form.patchValue({ commonName: 'Okapi', rangeRegion: 'Worldwide' });
    form.submit();
    expect(create).not.toHaveBeenCalled();
    expect(form.form.controls.habitatTypes.invalid).toBe(true);
  });

  it('appends selected types in order and saves them in that order', () => {
    const { fixture, form, create, habitatCheckboxes } = setup();
    form.form.controls.commonName.setValue('Okapi');
    habitatCheckboxes()
      .find((checkbox) => checkbox.value === 'deep sea')!
      .click();
    fixture.detectChanges();
    habitatCheckboxes()
      .find((checkbox) => checkbox.value === 'forest')!
      .click();
    fixture.detectChanges();
    expect(
      habitatCheckboxes()
        .filter((checkbox) => checkbox.checked)
        .map((checkbox) => checkbox.value),
    ).toEqual(['forest', 'deep sea']);
    makeFormValid(form);
    form.submit();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ habitatTypes: ['deep sea', 'forest'] }),
    );
  });

  it('removes an unselected type without changing the order of the others', () => {
    const { form } = setup();
    form.toggleHabitatType('forest');
    form.toggleHabitatType('ocean');
    form.toggleHabitatType('freshwater');
    form.toggleHabitatType('ocean');
    expect(form.form.controls.habitatTypes.value).toEqual(['forest', 'freshwater']);
  });

  it('disables remaining types at the limit and re-enables them after a removal', () => {
    const { fixture, form, habitatCheckboxes } = setup();
    for (const type of ['forest', 'ocean', 'freshwater', 'desert', 'wetland']) {
      form.toggleHabitatType(type);
    }
    fixture.detectChanges();
    expect(form.habitatTypesFull()).toBe(true);
    expect(habitatCheckboxes().filter((checkbox) => checkbox.disabled)).toHaveLength(14);
    form.toggleHabitatType('ocean');
    fixture.detectChanges();
    expect(form.habitatTypesFull()).toBe(false);
    expect(habitatCheckboxes().every((checkbox) => !checkbox.disabled)).toBe(true);
  });

  it('loads and saves multiple selected types in their stored order', () => {
    const loaded = { ...okapi, habitatTypes: ['ocean', 'freshwater'] } as Animal;
    const { fixture, form, update, habitatCheckboxes } = setup('3', loaded);
    fixture.detectChanges();
    expect(form.form.controls.habitatTypes.value).toEqual(['ocean', 'freshwater']);
    expect(
      habitatCheckboxes()
        .filter((checkbox) => checkbox.checked)
        .map((checkbox) => checkbox.value),
    ).toEqual(['freshwater', 'ocean']);
    makeFormValid(form);
    form.submit();
    expect(update).toHaveBeenCalledWith(
      3,
      expect.objectContaining({ habitatTypes: ['ocean', 'freshwater'] }),
    );
  });

  it('resets the selected types to an empty array when adding another animal', () => {
    const { form } = setup();
    form.toggleHabitatType('forest');
    form.addAnother();
    expect(form.form.controls.habitatTypes.value).toEqual([]);
    form.toggleHabitatType('ocean');
    form.addAnother();
    expect(form.form.controls.habitatTypes.value).toEqual([]);
  });

  it('blocks submit when more habitat types are selected than the form allows', () => {
    const { form, create } = setup();
    form.form.controls.habitatTypes.setValue([
      'forest',
      'ocean',
      'freshwater',
      'desert',
      'wetland',
      'caves',
    ]);
    makeFormValid(form);
    form.submit();

    expect(form.form.controls.habitatTypes.invalid).toBe(true);
    expect(create).not.toHaveBeenCalled();
  });
});

describe('AnimalForm habitat type limits from form options', () => {
  function setup(maxHabitatTypes: number, importResult?: WikipediaImport) {
    const create = vi.fn(() => of({ id: 9 }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter([{ path: 'animals/:id', redirectTo: '/' }]),
        provideAdminRole('tester'),
        {
          provide: FormOptionsService,
          useValue: {
            isConfigured: true,
            get: () => of({ ...FORM_OPTIONS_FIXTURE, maxHabitatTypes }),
            getEndemicPlaces: () => of([]),
          },
        },
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            create,
            importFromWikipedia: vi.fn(() => of(importResult ?? shoebill())),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.detectChanges();
    return { fixture, form: fixture.componentInstance, create };
  }

  it('honors a lower habitat-type cap from the form options API', () => {
    const { fixture, form, create } = setup(3);
    for (const type of ['forest', 'ocean', 'freshwater', 'desert']) {
      form.toggleHabitatType(type);
    }
    fixture.detectChanges();

    expect(form.form.controls.habitatTypes.value).toEqual(['forest', 'ocean', 'freshwater']);
    expect(form.habitatTypesFull()).toBe(true);

    form.form.controls.habitatTypes.setValue(['forest', 'ocean', 'freshwater', 'desert']);
    makeFormValid(form);
    form.submit();
    expect(form.form.controls.habitatTypes.invalid).toBe(true);
    expect(create).not.toHaveBeenCalled();
  });

  it('stops Wikipedia habitat suggestions at the form-options cap', () => {
    const { form } = setup(
      3,
      shoebill({
        suggestedHabitatTypes: ['freshwater', 'wetland', 'forest', 'ocean'],
      }),
    );
    form.wikiUrl.set('Shoebill');
    form.importFromWikipedia();

    expect(form.form.controls.habitatTypes.value).toEqual(['freshwater', 'wetland', 'forest']);
  });
});

describe('AnimalForm photo limits from form options', () => {
  function setup(maxImages: number) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter([]),
        provideAdminRole('tester'),
        {
          provide: FormOptionsService,
          useValue: {
            isConfigured: true,
            get: () => of({ ...FORM_OPTIONS_FIXTURE, maxImages }),
            getEndemicPlaces: () => of([]),
          },
        },
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            create: vi.fn(() => of({ id: 9 })),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.detectChanges();
    return {
      fixture,
      form: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement,
    };
  }

  it('honors a lower photo cap from the form options API', () => {
    const { fixture, form, element } = setup(2);
    form.addImageRow();
    form.addImageRow();
    fixture.detectChanges();

    expect(form.imageRows.length).toBe(2);
    expect(form.maxImages()).toBe(2);
    expect(element.querySelector<HTMLButtonElement>('.image-actions button')!.disabled).toBe(true);
  });
});

describe('AnimalForm image previews', () => {
  const imageUrl = 'https://upload.wikimedia.org/wikipedia/commons/okapi.jpg';
  const animal = {
    ...emptyMeasurements,
    id: 1,
    commonName: 'Okapi',
    thumbnail: {
      src: '/media/ab/okapi-960.webp',
      srcset: '/media/ab/okapi-960.webp 960w',
      width: 960,
      height: 640,
    },
  } as Animal;

  function setup() {
    const service = {
      getAll: vi.fn(() => of([])),
      getById: vi.fn(() => of(animal)),
      getImages: vi.fn(() => of([{ kind: 'unspecified', url: imageUrl, caption: null }])),
      importFromWikipedia: vi.fn(() => of(shoebill())),
      create: vi.fn(() => of(animal)),
    };
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter([]),
        { provide: AnimalService, useValue: service },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.detectChanges();
    return {
      fixture,
      form: fixture.componentInstance,
      service,
      element: fixture.nativeElement as HTMLElement,
    };
  }

  it('keeps an empty preview frame and does not request an image for an invalid URL', () => {
    const { fixture, form } = setup();
    const frame = (): HTMLElement => fixture.nativeElement.querySelector('.preview-frame');
    const urlControl = form.imageRows.at(0).get('url')!;

    expect(frame()).not.toBeNull();
    expect(frame().querySelector('img')).toBeNull();
    expect(frame().textContent).toContain(
      'No picture yet. If Wikipedia has none, paste an image URL from Wikimedia Commons.',
    );
    expect(form.canPreviewImage('images.0.url')).toBe(false);

    urlControl.setValue('https://');
    fixture.detectChanges();

    expect(urlControl.invalid).toBe(true);
    expect(frame().querySelector('img')).toBeNull();
    expect(frame().textContent).toContain("That doesn't look like an image link.");
    expect(form.canPreviewImage('images.0.url')).toBe(false);

    urlControl.setValue('http://upload.wikimedia.org/image.jpg');
    fixture.detectChanges();

    expect(urlControl.invalid).toBe(true);
    expect(frame().querySelector('img')).toBeNull();
    expect(frame().textContent).toContain("That doesn't look like an image link.");
    expect(form.canPreviewImage('images.0.url')).toBe(false);
  });

  it('shows the invalid-link hint when a visible preview is changed to an invalid URL', () => {
    const { fixture, form } = setup();
    const urlControl = form.imageRows.at(0).get('url')!;
    const frame = (): HTMLElement => fixture.nativeElement.querySelector('.preview-frame');

    urlControl.setValue(imageUrl);
    fixture.detectChanges();
    expect(frame().querySelector('img')?.getAttribute('src')).toBe(imageUrl);

    for (const invalidUrl of ['https://', 'abc']) {
      urlControl.setValue(invalidUrl);
      fixture.detectChanges();

      expect(urlControl.untouched).toBe(true);
      expect(frame().querySelector('img')).toBeNull();
      expect(frame().textContent).toContain("That doesn't look like an image link.");
      expect(fixture.nativeElement.querySelector('.image-row > .field-error')).toBeNull();
    }
  });

  it('shows the invalid-link hint after a Wikipedia import preview is edited', () => {
    const { fixture, form } = setup();
    form.wikiUrl.set('Bengal tiger');
    form.importFromWikipedia();
    fixture.detectChanges();

    const urlControl = form.imageRows.at(0).get('url')!;
    const importedUrl = urlControl.value;
    const frame = fixture.nativeElement.querySelector('.preview-frame') as HTMLElement;
    expect(frame.querySelector('img')?.getAttribute('src')).toBe(importedUrl);

    urlControl.setValue('abc');
    fixture.detectChanges();

    expect(urlControl.untouched).toBe(true);
    expect(frame.querySelector('img')).toBeNull();
    expect(frame.textContent).toContain("That doesn't look like an image link.");
    expect(fixture.nativeElement.querySelector('.image-row > .field-error')).toBeNull();
  });

  it('shows the not-found hint inside the preview frame after an image error', () => {
    const { fixture, form } = setup();
    form.imageRows.at(0).get('url')!.setValue(imageUrl);
    fixture.detectChanges();

    expect(form.canPreviewImage('images.0.url')).toBe(true);
    expect(
      (fixture.nativeElement.querySelector('.image-row input[type="url"]') as HTMLInputElement)
        .value,
    ).toBe(imageUrl);
    expect(form.imageRows.at(0).get('url')!.valid).toBe(true);
    const image = fixture.nativeElement.querySelector(
      '.preview-frame img',
    ) as HTMLImageElement | null;
    expect(image).not.toBeNull();
    image?.dispatchEvent(new Event('error'));
    expect(form.previewFailed(imageUrl)).toBe(true);
    fixture.detectChanges();

    const frame = fixture.nativeElement.querySelector('.preview-frame') as HTMLElement;
    expect(frame.querySelector('img')).toBeNull();
    expect(frame.textContent).toContain('No picture found at this link.');
  });

  it('updates the preview source when a valid URL changes and shows not-found after its error', () => {
    const { fixture, form } = setup();
    const urlControl = form.imageRows.at(0).get('url')!;
    urlControl.setValue(imageUrl);
    fixture.detectChanges();
    const oldImage = fixture.nativeElement.querySelector('.preview-frame img') as HTMLImageElement;

    const newUrl = 'https://upload.wikimedia.org/wikipedia/commons/new-image.jpg';
    urlControl.setValue(newUrl);
    fixture.detectChanges();
    const newImage = fixture.nativeElement.querySelector(
      '.preview-frame img',
    ) as HTMLImageElement | null;

    expect(newImage).not.toBeNull();
    expect(newImage!.getAttribute('src')).toBe(newUrl);
    expect(newImage).toBe(oldImage);
    expect(form.previewFailed(newUrl)).toBe(false);

    newImage!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    const frame = fixture.nativeElement.querySelector('.preview-frame') as HTMLElement;
    expect(frame.querySelector('img')).toBeNull();
    expect(frame.textContent).toContain('No picture found at this link.');
  });

  it('shows the empty hint when the URL is cleared after a visible preview', () => {
    const { fixture, form } = setup();
    const urlControl = form.imageRows.at(0).get('url')!;
    urlControl.setValue(imageUrl);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.preview-frame img')).not.toBeNull();

    urlControl.setValue('');
    fixture.detectChanges();

    const frame = fixture.nativeElement.querySelector('.preview-frame') as HTMLElement;
    expect(frame.querySelector('img')).toBeNull();
    expect(frame.textContent).toContain(
      'No picture yet. If Wikipedia has none, paste an image URL from Wikimedia Commons.',
    );
  });

  it('disables Add picture at ten rows and enables it after removing a row', () => {
    const { fixture, form, element } = setup();
    for (let index = 1; index < 10; index++) form.addImageRow();
    fixture.detectChanges();

    expect(form.imageRows.length).toBe(10);
    const addButton = element.querySelector<HTMLButtonElement>('.image-actions button')!;
    expect(addButton.disabled).toBe(true);
    expect(element.querySelector('.image-actions .hint')?.textContent?.trim()).toBe(
      '10 photos is the maximum.',
    );

    form.removeImageRow(5);
    fixture.detectChanges();
    expect(form.imageRows.length).toBe(9);
    expect(element.querySelector<HTMLButtonElement>('.image-actions button')!.disabled).toBe(false);
  });

  it('shows the API maximum-photo message in the existing error line', () => {
    const { fixture, form, element, service } = setup();
    form.form.patchValue({
      commonName: 'Okapi',
      iucnStatus: 'least concern',
      taxonomicClass: 'mammal',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });
    for (let index = 1; index < 10; index++) form.addImageRow();
    for (const [index, row] of form.imageRows.controls.entries()) {
      row.patchValue({
        url: `https://example.test/photo-${index + 1}.jpg`,
        focusX: 50,
        focusY: 50,
      });
    }
    service.create.mockImplementation(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'An animal can have at most 10 photos.' },
          }),
      ),
    );

    form.submit();
    fixture.detectChanges();

    expect(element.querySelector('form > .field-error')?.textContent?.trim()).toBe(
      'An animal can have at most 10 photos.',
    );
  });

  it('retries a previously failed image after its URL is edited', () => {
    const { fixture, form } = setup();
    const urlControl = form.imageRows.at(0).get('url')!;
    urlControl.setValue(imageUrl);
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector(
      '.preview-frame img',
    ) as HTMLImageElement | null;
    expect(image).not.toBeNull();
    image!.dispatchEvent(new Event('error'));
    expect(form.previewFailed(imageUrl)).toBe(true);
    fixture.detectChanges();

    urlControl.setValue('https://upload.wikimedia.org/wikipedia/commons/other.jpg');
    fixture.detectChanges();
    urlControl.setValue(imageUrl);
    expect(form.previewFailed(imageUrl)).toBe(false);
    fixture.detectChanges();

    const retriedImage = fixture.nativeElement.querySelector(
      '.preview-frame img',
    ) as HTMLImageElement | null;
    expect(form.previewFailed(imageUrl)).toBe(false);
    expect(retriedImage).not.toBeNull();
    expect(retriedImage!.getAttribute('src')).toBe(imageUrl);
  });

  it('clears failed preview state when an animal finishes loading', () => {
    const { fixture, form } = setup();
    form.markPreviewFailed(imageUrl);
    expect(form.previewFailed(imageUrl)).toBe(true);

    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();

    expect(form.previewFailed(imageUrl)).toBe(false);
  });
});

describe('AnimalForm image reordering', () => {
  const animal = {
    ...emptyMeasurements,
    id: 1,
    commonName: 'Okapi',
  } as Animal;
  const images = [0, 1, 2].map((index) => ({
    kind: 'unspecified',
    url: `https://example.com/image-${index}.jpg`,
    caption: `Caption ${index}`,
    attribution: `Credit ${index}`,
    sourcePageUrl: `https://commons.wikimedia.org/wiki/File:Image-${index}.jpg`,
    licenseName: `CC BY ${index}.0`,
    licenseUrl: `https://creativecommons.org/licenses/by/${index}.0/`,
    focusX: index === 0 ? 15 : index === 1 ? 45 : null,
    focusY: index === 0 ? 20 : index === 1 ? 55 : null,
    media: {
      src: `/media/${index}/image-${index}-960.webp`,
      srcset: `/media/${index}/image-${index}-960.webp 960w`,
      width: 960,
      height: 640,
    },
    sortOrder: index,
  }));

  function setup(loadedImages: typeof images = [], id?: string) {
    const create = vi.fn((_payload: unknown) => of(animal));
    const update = vi.fn((_id: number, _payload: unknown) => of(animal));
    const getImages = vi.fn(() => of(loadedImages));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter([{ path: 'animals/:id', redirectTo: '/' }]),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            getById: vi.fn(() => of(animal)),
            getImages,
            create,
            update,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return { fixture, form: fixture.componentInstance, create, update, getImages };
  }

  const rowUrls = (element: HTMLElement): string[] =>
    Array.from(
      element.querySelectorAll<HTMLInputElement>('.image-row input[formControlName="url"]'),
    ).map((input) => input.value);

  const button = (row: Element, label: string): HTMLButtonElement =>
    Array.from(row.querySelectorAll<HTMLButtonElement>('button')).find(
      (candidate) => candidate.textContent?.trim() === label,
    )!;

  it('explains the default crop for an unchanged image without a focus point', () => {
    const { fixture } = setup(images, '1');
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain(
      "Click the animal's head or main part to keep it in view on cards.",
    );
    expect(element.querySelectorAll('.image-row')[2].textContent).toContain(
      'No focus point yet: cards use the default crop.',
    );
  });

  it('reorders loaded rows and excludes media and thumbnail from the PUT body', () => {
    const { fixture, form, update, getImages } = setup(images, '1');
    const element = fixture.nativeElement as HTMLElement;
    const urls = images.map((image) => image.url);

    expect(getImages).toHaveBeenCalledOnce();
    expect(rowUrls(element)).toEqual(urls);
    expect(form.imageRows.at(0).get('licenseName')?.value).toBe(images[0].licenseName);
    expect(form.imageRows.at(0).get('licenseUrl')?.value).toBe(images[0].licenseUrl);

    button(element.querySelectorAll('.image-row')[0], 'Move down').click();
    fixture.detectChanges();
    expect(rowUrls(element)).toEqual([urls[1], urls[0], urls[2]]);

    button(element.querySelectorAll('.image-row')[2], 'Move up').click();
    fixture.detectChanges();
    expect(rowUrls(element)).toEqual([urls[1], urls[2], urls[0]]);

    const rows = element.querySelectorAll('.image-row');
    expect(rows[0].querySelector('label')?.textContent).toContain('Main photo');
    expect(rows[0].querySelector('button.btn-danger')).toBeNull();
    expect(button(rows[0], 'Move up').disabled).toBe(true);
    expect(button(rows[2], 'Move down').disabled).toBe(true);
    expect(rows[2].querySelector('button.btn-danger')).not.toBeNull();

    makeFormValid(form);
    form.submit();

    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0][1]).not.toHaveProperty('thumbnail');
    const savedImages = (update.mock.calls[0][1] as { images: unknown[] }).images;
    expect(savedImages).toEqual([
      {
        kind: 'unspecified',
        url: urls[1],
        caption: 'Caption 1',
        attribution: 'Credit 1',
        sourcePageUrl: images[1].sourcePageUrl,
        licenseName: images[1].licenseName,
        licenseUrl: images[1].licenseUrl,
        focusX: 45,
        focusY: 55,
      },
      {
        kind: 'unspecified',
        url: urls[2],
        caption: 'Caption 2',
        attribution: 'Credit 2',
        sourcePageUrl: images[2].sourcePageUrl,
        licenseName: images[2].licenseName,
        licenseUrl: images[2].licenseUrl,
        focusX: null,
        focusY: null,
      },
      {
        kind: 'unspecified',
        url: urls[0],
        caption: 'Caption 0',
        attribution: 'Credit 0',
        sourcePageUrl: images[0].sourcePageUrl,
        licenseName: images[0].licenseName,
        licenseUrl: images[0].licenseUrl,
        focusX: 15,
        focusY: 20,
      },
    ]);
  });

  it('resets an unchanged photo focus and keeps the reset button disabled for a new URL', () => {
    const { form } = setup(images, '1');
    form.resetPhotoFocus(0);
    expect(form.imageRows.at(0).get('focusX')?.value).toBeNull();
    expect(form.imageRows.at(0).get('focusY')?.value).toBeNull();

    form.addImageRow();
    const newRow = form.imageRows.at(3);
    newRow.patchValue({
      url: 'https://upload.wikimedia.org/wikipedia/commons/new-image.jpg',
      focusX: 60,
      focusY: 40,
    });
    form.resetPhotoFocus(3);
    expect(newRow.get('focusX')?.value).toBe(60);
    expect(newRow.get('focusY')?.value).toBe(40);
  });

  it('makes a selected image the main photo, focuses it, and saves all rows in the new order', async () => {
    const fourthImage = {
      ...images[0],
      url: 'https://example.com/image-3.jpg',
      caption: 'Caption 3',
      attribution: 'Credit 3',
      sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Image-3.jpg',
      licenseName: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      focusX: 75,
      focusY: 32,
    };
    const rows = [...images, fourthImage];
    const { fixture, form, update } = setup(rows, '1');
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const urls = rows.map((image) => image.url);
    const imageRows = element.querySelectorAll('.image-row');

    expect(form.form.dirty).toBe(false);
    expect(
      Array.from(imageRows[0].querySelectorAll('button')).some(
        (candidate) => candidate.textContent?.trim() === 'Make main photo',
      ),
    ).toBe(false);
    button(imageRows[3], 'Make main photo').click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(rowUrls(element)).toEqual([urls[3], urls[1], urls[2], urls[0]]);
    expect(form.form.dirty).toBe(true);
    expect(document.activeElement).toBe(
      element.querySelector('.image-row input[formControlName="url"]'),
    );

    makeFormValid(form);
    form.submit();
    expect(update).toHaveBeenCalledOnce();
    const savedImages = (update.mock.calls[0][1] as { images: unknown[] }).images;
    expect(savedImages).toEqual(
      [fourthImage, rows[1], rows[2], rows[0]].map((image) => ({
        kind: 'unspecified',
        url: image.url,
        caption: image.caption,
        attribution: image.attribution,
        sourcePageUrl: image.sourcePageUrl,
        licenseName: image.licenseName,
        licenseUrl: image.licenseUrl,
        focusX: image.focusX ?? null,
        focusY: image.focusY ?? null,
      })),
    );
  });

  it('reorders only from the drag handle and clears its state after dropping', () => {
    const { fixture, form } = setup();
    const element = fixture.nativeElement as HTMLElement;
    for (let index = 0; index < 3; index++) {
      if (index > 0) form.addImageRow();
      const row = form.imageRows.at(index);
      row.get('url')?.setValue(images[index].url);
      row.get('attribution')?.setValue(images[index].attribution);
      row.get('sourcePageUrl')?.setValue(images[index].sourcePageUrl);
    }
    fixture.detectChanges();

    const createDragEvent = (type: string, dataTransfer?: DataTransfer): DragEvent => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      if (dataTransfer) Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
      return event as DragEvent;
    };
    const transfer = {
      effectAllowed: 'all',
      setData: vi.fn(),
    } as unknown as DataTransfer;
    const urls = images.map((image) => image.url);
    const rows = element.querySelectorAll('.image-row');
    const input = rows[2].querySelector<HTMLInputElement>('input[formControlName="url"]')!;
    const preview = rows[2].querySelector<HTMLImageElement>('img.preview')!;

    expect(rows[2].querySelector<HTMLElement>('.image-drag-handle')?.draggable).toBe(true);
    expect(input.draggable).toBe(false);
    expect(preview.draggable).toBe(false);

    input.dispatchEvent(createDragEvent('dragstart', transfer));
    rows[0].dispatchEvent(createDragEvent('dragover'));
    rows[0].dispatchEvent(createDragEvent('drop'));
    preview.dispatchEvent(createDragEvent('dragstart', transfer));
    rows[0].dispatchEvent(createDragEvent('dragover'));
    rows[0].dispatchEvent(createDragEvent('drop'));
    fixture.detectChanges();
    expect(rowUrls(element)).toEqual(urls);

    const handle = rows[2].querySelector<HTMLElement>('.image-drag-handle')!;
    handle.dispatchEvent(createDragEvent('dragstart', transfer));
    expect(transfer.setData).toHaveBeenCalledWith('text/plain', '2');
    expect(transfer.effectAllowed).toBe('move');
    const overSelf = createDragEvent('dragover');
    rows[2].dispatchEvent(overSelf);
    expect(overSelf.defaultPrevented).toBe(true);
    rows[2].dispatchEvent(createDragEvent('drop'));
    fixture.detectChanges();
    expect(rowUrls(element)).toEqual(urls);

    element
      .querySelectorAll('.image-row')[2]
      .querySelector<HTMLElement>('.image-drag-handle')!
      .dispatchEvent(createDragEvent('dragstart', transfer));
    element.querySelectorAll('.image-row')[0].dispatchEvent(createDragEvent('dragover'));
    element.querySelectorAll('.image-row')[0].dispatchEvent(createDragEvent('drop'));
    fixture.detectChanges();
    expect(rowUrls(element)).toEqual([urls[2], urls[0], urls[1]]);
    expect(form.draggedImageIndex()).toBeNull();
    expect(form.dropTargetImageIndex()).toBeNull();
  });

  it('prevents document dragover while dragging and removes listeners on exit and dragend', () => {
    const { fixture, form } = setup();
    for (let index = 0; index < 2; index++) {
      if (index > 0) form.addImageRow();
      form.imageRows.at(index).get('url')?.setValue(images[index].url);
    }
    fixture.detectChanges();

    const createDragEvent = (type: string, values: Record<string, unknown> = {}): DragEvent => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      for (const [key, value] of Object.entries(values)) {
        Object.defineProperty(event, key, { value });
      }
      return event as DragEvent;
    };
    const transfer = { effectAllowed: 'all', setData: vi.fn() } as unknown as DataTransfer;
    const handle = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '.image-drag-handle',
    )!;
    handle.dispatchEvent(createDragEvent('dragstart', { dataTransfer: transfer, clientY: 120 }));

    const documentOver = createDragEvent('dragover', { clientY: 8 });
    document.dispatchEvent(documentOver);
    expect(documentOver.defaultPrevented).toBe(true);

    fixture.nativeElement
      .querySelector('.image-row')
      .dispatchEvent(createDragEvent('dragleave', { relatedTarget: null, clientY: 120 }));
    const afterChildLeave = createDragEvent('dragover', { clientY: 8 });
    document.dispatchEvent(afterChildLeave);
    expect(afterChildLeave.defaultPrevented).toBe(true);

    document.dispatchEvent(createDragEvent('dragleave', { relatedTarget: null, clientY: 120 }));
    expect(form.draggedImageIndex()).toBe(0);
    const afterViewportExit = createDragEvent('dragover', { clientY: 8 });
    document.dispatchEvent(afterViewportExit);
    expect(afterViewportExit.defaultPrevented).toBe(false);

    fixture.nativeElement
      .querySelectorAll('.image-row')[1]
      .dispatchEvent(createDragEvent('dragover', { clientY: 120 }));
    const resumedDocumentOver = createDragEvent('dragover', { clientY: 8 });
    document.dispatchEvent(resumedDocumentOver);
    expect(resumedDocumentOver.defaultPrevented).toBe(true);

    handle.dispatchEvent(createDragEvent('dragend'));
    const afterDragEnd = createDragEvent('dragover', { clientY: 8 });
    document.dispatchEvent(afterDragEnd);
    expect(afterDragEnd.defaultPrevented).toBe(false);
    fixture.destroy();
  });

  it('hides reorder controls for one row and prevents removing or moving it', () => {
    const { fixture, form } = setup();
    const element = fixture.nativeElement as HTMLElement;

    expect(form.imageRows.length).toBe(1);
    expect(element.querySelector('.image-drag-handle')).toBeNull();
    expect(element.querySelector('button')?.textContent).not.toContain('Move');

    form.moveImageRow(0, 0);
    form.moveImageRow(-1, 0);
    form.moveImageRow(0, 1);
    form.removeImageRow(0);

    expect(form.imageRows.length).toBe(1);
  });

  it('clears credits for a replaced photo and restores them when the original URL returns', () => {
    const { form } = setup(images, '1');
    const row = form.imageRows.at(0);
    const originalUrl = images[0].url;
    const replacement = 'https://upload.wikimedia.org/wikipedia/commons/new-image.jpg';

    expect(row.get('attribution')?.value).toBe(images[0].attribution);
    expect(row.get('licenseName')?.value).toBe(images[0].licenseName);

    row.get('url')?.setValue(replacement);
    expect(form.isNewPhoto(row)).toBe(true);
    expect(row.get('attribution')?.value).toBe('');
    expect(row.get('sourcePageUrl')?.value).toBe('');
    expect(row.get('licenseName')?.value).toBe('');
    expect(row.get('licenseUrl')?.value).toBe('');
    expect(row.get('focusX')?.value).toBeNull();
    expect(row.get('focusY')?.value).toBeNull();

    row.get('url')?.setValue(originalUrl);
    expect(form.isNewPhoto(row)).toBe(false);
    expect(row.get('attribution')?.value).toBe(images[0].attribution);
    expect(row.get('sourcePageUrl')?.value).toBe(images[0].sourcePageUrl);
    expect(row.get('licenseName')?.value).toBe(images[0].licenseName);
    expect(row.get('licenseUrl')?.value).toBe(images[0].licenseUrl);
    expect(row.get('focusX')?.value).toBe(images[0].focusX);
    expect(row.get('focusY')?.value).toBe(images[0].focusY);
  });

  it('restores saved credits when the original photo URL returns with tracking parameters', () => {
    const { form, update } = setup(images, '1');
    const row = form.imageRows.at(0);
    const originalUrl = images[0].url;
    const replacement = 'https://upload.wikimedia.org/wikipedia/commons/new-image.jpg';

    row.get('url')?.setValue(replacement);
    expect(form.isNewPhoto(row)).toBe(true);
    expect(row.get('licenseName')?.value).toBe('');

    row.get('url')?.setValue(`${originalUrl}?utm_source=share&utm_medium=link`);
    expect(form.isNewPhoto(row)).toBe(false);
    expect(row.get('attribution')?.value).toBe(images[0].attribution);
    expect(row.get('sourcePageUrl')?.value).toBe(images[0].sourcePageUrl);
    expect(row.get('licenseName')?.value).toBe(images[0].licenseName);
    expect(row.get('licenseUrl')?.value).toBe(images[0].licenseUrl);
    expect(row.get('focusX')?.value).toBe(images[0].focusX);
    expect(row.get('focusY')?.value).toBe(images[0].focusY);

    makeFormValid(form);
    form.submit();

    const savedImages = (update.mock.calls[0][1] as { images: Array<Record<string, unknown>> })
      .images;
    expect(savedImages[0]).toEqual(
      expect.objectContaining({
        url: `${originalUrl}?utm_source=share&utm_medium=link`,
        licenseName: images[0].licenseName,
        licenseUrl: images[0].licenseUrl,
        focusX: images[0].focusX,
        focusY: images[0].focusY,
      }),
    );
  });

  it('restores saved credits when a loaded Wikimedia thumbnail returns at another width', () => {
    const thumbnail =
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Okapi.jpg/320px-Okapi.jpg';
    const loaded = [
      {
        ...images[0],
        url: thumbnail,
      },
    ];
    const { form, update } = setup(loaded, '1');
    const row = form.imageRows.at(0);
    const replacement = 'https://upload.wikimedia.org/wikipedia/commons/new-image.jpg';
    const enlarged =
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Okapi.jpg/1280px-Okapi.jpg';

    row.get('url')?.setValue(replacement);
    expect(form.isNewPhoto(row)).toBe(true);
    expect(row.get('licenseName')?.value).toBe('');

    row.get('url')?.setValue(enlarged);
    expect(form.isNewPhoto(row)).toBe(false);
    expect(row.get('attribution')?.value).toBe(images[0].attribution);
    expect(row.get('sourcePageUrl')?.value).toBe(images[0].sourcePageUrl);
    expect(row.get('licenseName')?.value).toBe(images[0].licenseName);
    expect(row.get('licenseUrl')?.value).toBe(images[0].licenseUrl);
    expect(row.get('focusX')?.value).toBe(images[0].focusX);
    expect(row.get('focusY')?.value).toBe(images[0].focusY);

    makeFormValid(form);
    form.submit();

    const savedImages = (update.mock.calls[0][1] as { images: Array<Record<string, unknown>> })
      .images;
    expect(savedImages[0]).toEqual(
      expect.objectContaining({
        url: enlarged,
        licenseName: images[0].licenseName,
        licenseUrl: images[0].licenseUrl,
        focusX: images[0].focusX,
        focusY: images[0].focusY,
      }),
    );
  });

  it('keeps a custom saved licence selectable and syncs the catalogue licence URL', () => {
    const custom = [
      {
        ...images[0],
        licenseName: 'Photographer licence',
        licenseUrl: 'https://example.org/licence',
      },
    ];
    const { fixture, form, update } = setup(custom, '1');
    const element = fixture.nativeElement as HTMLElement;
    const select = element.querySelector<HTMLSelectElement>(
      '.image-row select[formControlName="licenseName"]',
    )!;
    const row = form.imageRows.at(0);

    expect(form.hasOtherLicense(row)).toBe(true);
    expect(Array.from(select.options).map((option) => option.textContent?.trim())).toContain(
      'Other: Photographer licence',
    );
    expect(select.value).toBe('Photographer licence');

    select.value = 'CC BY 4.0';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(row.get('licenseName')?.value).toBe('CC BY 4.0');
    expect(row.get('licenseUrl')?.value).toBe('https://creativecommons.org/licenses/by/4.0/');
    expect(form.hasOtherLicense(row)).toBe(false);

    select.value = '';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(row.get('licenseName')?.value).toBe('');
    expect(row.get('licenseUrl')?.value).toBe('');

    select.value = 'Public domain';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(row.get('licenseName')?.value).toBe('Public domain');
    expect(row.get('licenseUrl')?.value).toBe('');

    makeFormValid(form);
    form.submit();
    expect(update.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        images: [
          expect.objectContaining({
            licenseName: 'Public domain',
            licenseUrl: null,
          }),
        ],
      }),
    );
  });

  it('saves a replaced photo without the previous licence fields', () => {
    const { form, update } = setup(images, '1');
    const row = form.imageRows.at(0);
    const replacement = 'https://upload.wikimedia.org/wikipedia/commons/new-image.jpg';

    row.get('url')?.setValue(replacement);
    makeFormValid(form);
    form.submit();

    expect(update).toHaveBeenCalledOnce();
    const savedImages = (update.mock.calls[0][1] as { images: Array<Record<string, unknown>> })
      .images;
    expect(savedImages[0]).toEqual({
      kind: 'unspecified',
      url: replacement,
      caption: null,
      attribution: null,
      sourcePageUrl: null,
      licenseName: null,
      licenseUrl: null,
      focusX: 50,
      focusY: 50,
    });
    expect(savedImages[1]).toEqual(
      expect.objectContaining({
        url: images[1].url,
        licenseName: images[1].licenseName,
        licenseUrl: images[1].licenseUrl,
      }),
    );
  });
});

describe('AnimalForm image credit lookup', () => {
  const openversePage = 'https://openverse.org/?id=7f6d2fb2-1234-4a56-9876-123456789abc';
  const lookupResult: ImageCreditLookup = {
    url: 'https://images.openverse.org/example.jpg',
    attribution: 'API author',
    sourcePageUrl: 'https://openverse.org/image/7f6d2fb2-1234-4a56-9876-123456789abc',
    licenseName: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
  };

  function setup(response: Observable<ImageCreditLookup>, role = 'tester') {
    const lookupImagesCredit = vi.fn(() => response);
    const service = { getAll: vi.fn(() => of([])), lookupImagesCredit };
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter(testRoutes),
        { provide: AnimalService, useValue: service },
        { provide: AdminKeyService, useValue: { role: () => role } },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.detectChanges();
    return {
      fixture,
      form: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement,
      service,
    };
  }

  function blurImageUrl(element: HTMLElement): void {
    element
      .querySelector<HTMLInputElement>('input[formControlName="url"]')!
      .dispatchEvent(new Event('blur'));
  }

  it('uses the verified licence, fills photo credits, and clears all old values on replacement', () => {
    const { fixture, form, element, service } = setup(of(lookupResult));
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(openversePage);
    row.get('attribution')?.setValue('My author');
    row.get('licenseName')?.setValue('My licence');
    row.get('licenseUrl')?.setValue('https://example.com/my-licence');
    fixture.detectChanges();

    blurImageUrl(element);
    fixture.detectChanges();

    expect(service.lookupImagesCredit).toHaveBeenCalledWith(openversePage);
    expect(row.get('url')?.value).toBe(lookupResult.url);
    expect(row.get('attribution')?.value).toBe('My author');
    expect(row.get('licenseName')?.value).toBe(lookupResult.licenseName);
    expect(row.get('licenseUrl')?.value).toBe(lookupResult.licenseUrl);
    expect(row.get('sourcePageUrl')?.value).toBe(lookupResult.sourcePageUrl);
    expect(form.imageLookupResult(0)?.licenseUrl).toBe(lookupResult.licenseUrl);

    row.patchValue({ focusX: 24, focusY: 38 });
    row.get('url')?.setValue('https://example.com/user-photo.jpg');
    expect(row.get('attribution')?.value).toBe('');
    expect(row.get('sourcePageUrl')?.value).toBe('');
    expect(row.get('licenseName')?.value).toBe('');
    expect(row.get('licenseUrl')?.value).toBe('');
    expect(row.get('focusX')?.value).toBeNull();
    expect(row.get('focusY')?.value).toBeNull();

    row.get('url')?.setValue(openversePage);
    blurImageUrl(element);
    fixture.detectChanges();

    expect(row.get('attribution')?.value).toBe(lookupResult.attribution);
    expect(row.get('sourcePageUrl')?.value).toBe(lookupResult.sourcePageUrl);
    expect(row.get('licenseName')?.value).toBe(lookupResult.licenseName);
    expect(row.get('licenseUrl')?.value).toBe(lookupResult.licenseUrl);
    expect(service.lookupImagesCredit).toHaveBeenCalledTimes(2);
  });

  it('shows the ND server message without changing other fields or breaking the preview', () => {
    const { fixture, form, element, service } = setup(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error:
              'This image does not allow changes (ND licence). The site crops photos and adds text, so it cannot be used.',
          }),
      ),
    );
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(openversePage);
    row.get('attribution')?.setValue('Typed author');
    fixture.detectChanges();

    blurImageUrl(element);
    fixture.detectChanges();

    expect(service.lookupImagesCredit).toHaveBeenCalledOnce();
    expect(row.get('url')?.value).toBe(openversePage);
    expect(row.get('attribution')?.value).toBe('Typed author');
    const message =
      'This image does not allow changes (ND licence). The site crops photos and adds text, so it cannot be used.';
    expect(form.imageCreditLookupMessage(0)).toBe(message);
    expect(element.querySelector('[role="alert"]')?.textContent?.trim()).toBe(message);
    expect(row.get('sourcePageUrl')?.value).toBe('');
    expect(row.get('licenseName')?.value).toBe('');
    expect(row.get('licenseUrl')?.value).toBe('');
    expect(form.previewFailed(openversePage)).toBe(false);
  });

  it('skips direct image URLs and checks new supported image URLs', () => {
    const { fixture, form, element, service } = setup(of(lookupResult));
    const row = form.imageRows.at(0);

    row.get('url')?.setValue('https://images.openverse.org/example.jpg');
    fixture.detectChanges();
    blurImageUrl(element);
    expect(service.lookupImagesCredit).not.toHaveBeenCalled();

    row.get('url')?.setValue(openversePage);
    row.get('attribution')?.setValue('Existing author');
    row.get('sourcePageUrl')?.setValue('https://example.com/source');
    row.get('licenseName')?.setValue('Public domain');
    row.get('licenseUrl')?.setValue('https://example.com/licence');
    fixture.detectChanges();
    blurImageUrl(element);
    expect(service.lookupImagesCredit).toHaveBeenCalledOnce();
    expect(service.lookupImagesCredit).toHaveBeenCalledWith(openversePage);
  });

  it('does not look up image credits unless signed in as a tester or admin', () => {
    const { fixture, form, element, service } = setup(of(lookupResult), 'viewer');
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(openversePage);
    fixture.detectChanges();
    blurImageUrl(element);
    expect(service.lookupImagesCredit).not.toHaveBeenCalled();
  });

  it('looks up credits from a Commons file page and fills empty fields', () => {
    const commonsPage = 'https://commons.wikimedia.org/wiki/File:Okapia_johnstoni.jpg';
    const commonsResult: ImageCreditLookup = {
      url: 'https://upload.wikimedia.org/wikipedia/commons/9/9f/Okapia_johnstoni.jpg',
      attribution: 'Commons photographer',
      sourcePageUrl: commonsPage,
      licenseName: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    };
    const { fixture, form, element, service } = setup(of(commonsResult));
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(commonsPage);
    fixture.detectChanges();

    blurImageUrl(element);
    fixture.detectChanges();

    expect(service.lookupImagesCredit).toHaveBeenCalledWith(commonsPage);
    expect(row.get('url')?.value).toBe(commonsResult.url);
    expect(row.get('attribution')?.value).toBe(commonsResult.attribution);
    expect(row.get('sourcePageUrl')?.value).toBe(commonsResult.sourcePageUrl);
    expect(row.get('licenseName')?.value).toBe(commonsResult.licenseName);
    expect(row.get('licenseUrl')?.value).toBe(commonsResult.licenseUrl);
  });

  it.each([
    'https://www.commons.wikimedia.org/wiki/File:Okapia_johnstoni.jpg',
    'https://commons.wikimedia.org/w/index.php?title=File:Okapia_johnstoni.jpg',
    'https://www.openverse.org/image/7f6d2fb2-1234-4a56-9876-123456789abc',
    'https://openverse.org/en/image/7f6d2fb2-1234-4a56-9876-123456789abc',
  ])('looks up credits from the supported source page %s', (url) => {
    const { fixture, form, element, service } = setup(of(lookupResult));
    form.imageRows.at(0).get('url')?.setValue(url);
    fixture.detectChanges();

    blurImageUrl(element);

    expect(service.lookupImagesCredit).toHaveBeenCalledOnce();
    expect(service.lookupImagesCredit).toHaveBeenCalledWith(url);
  });

  it.each([
    'http://commons.wikimedia.org/wiki/File:Okapia_johnstoni.jpg',
    'https://commons.wikimedia.org/wiki/Okapi',
    'https://commons.wikimedia.org.evil.com/wiki/File:Okapia_johnstoni.jpg',
    'https://openverse.org.evil.com/image/7f6d2fb2-1234-4a56-9876-123456789abc',
    'https://openverse.org/gallery',
    'https://openverse.org/?id=',
    'https://images.openverse.org/example.jpg',
  ])('does not look up credits for the unsupported URL %s', (url) => {
    const { fixture, form, element, service } = setup(of(lookupResult));
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(url);
    row.get('attribution')?.setValue('Typed author');
    fixture.detectChanges();

    blurImageUrl(element);

    expect(service.lookupImagesCredit).not.toHaveBeenCalled();
    expect(row.get('attribution')?.value).toBe('Typed author');
  });

  it.each([
    'https://commons.wikimedia.org/wiki/File%3AOkapia_johnstoni.jpg',
    'https://commons.wikimedia.org/wiki/file:Okapia_johnstoni.jpg',
  ])('looks up credits from the Commons File page %s', (url) => {
    const { fixture, form, element, service } = setup(of(lookupResult));
    form.imageRows.at(0).get('url')?.setValue(url);
    fixture.detectChanges();

    blurImageUrl(element);

    expect(service.lookupImagesCredit).toHaveBeenCalledOnce();
    expect(service.lookupImagesCredit).toHaveBeenCalledWith(url);
  });

  it.each([
    'https://en.wikipedia.org/wiki/File:Okapia_johnstoni.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/9/9f/Okapia_johnstoni.jpg',
    'https://commons.wikimedia.org/w/index.php?title=Okapi',
    'https://commons.wikimedia.org/w/index.php',
  ])('does not look up credits for the unsupported URL %s', (url) => {
    const { fixture, form, element, service } = setup(of(lookupResult));
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(url);
    row.get('attribution')?.setValue('Typed author');
    fixture.detectChanges();

    blurImageUrl(element);

    expect(service.lookupImagesCredit).not.toHaveBeenCalled();
    expect(row.get('attribution')?.value).toBe('Typed author');
  });

  it('warns when a looked-up photo is narrower than 800 pixels', () => {
    const { fixture, form, element } = setup(of({ ...lookupResult, width: 799 }));
    form.imageRows.at(0).get('url')?.setValue(openversePage);
    fixture.detectChanges();

    blurImageUrl(element);
    fixture.detectChanges();

    expect(element.querySelector('.photo-row-size-warning')?.textContent).toContain(
      'Only 799 px wide',
    );
  });

  it('does not warn when a looked-up photo is 800 pixels wide', () => {
    const { fixture, form, element } = setup(of({ ...lookupResult, width: 800 }));
    form.imageRows.at(0).get('url')?.setValue(openversePage);
    fixture.detectChanges();

    blurImageUrl(element);
    fixture.detectChanges();

    expect(element.querySelector('.photo-row-size-warning')).toBeNull();
  });

  it('warns when a looked-up photo is already used on another animal', () => {
    const { fixture, form, element } = setup(
      of({ ...lookupResult, usedOnAnimal: { id: 99, commonName: 'Another okapi' } }),
    );
    form.imageRows.at(0).get('url')?.setValue(openversePage);
    fixture.detectChanges();

    blurImageUrl(element);
    fixture.detectChanges();

    const hint = element.querySelector<HTMLAnchorElement>('.photo-row-used-hint a');
    expect(hint?.getAttribute('href')).toBe('/animals/99');
    expect(hint?.textContent).toContain('This photo is also used on Another okapi.');
  });

  it('shows a generic lookup error without changing typed credits', () => {
    const { fixture, form, element } = setup(
      throwError(() => new HttpErrorResponse({ status: 500, statusText: 'Server Error' })),
    );
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(openversePage);
    row.get('attribution')?.setValue('Typed author');
    fixture.detectChanges();

    blurImageUrl(element);
    fixture.detectChanges();

    expect(form.imageCreditLookupMessage(0)).toBe('Could not look up image credit.');
    expect(element.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      'Could not look up image credit.',
    );
    expect(row.get('url')?.value).toBe(openversePage);
    expect(row.get('attribution')?.value).toBe('Typed author');
  });

  it('ignores a lookup that finishes after the photo URL has changed', () => {
    const pending = new Subject<ImageCreditLookup>();
    const { fixture, form, element } = setup(pending);
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(openversePage);
    fixture.detectChanges();
    blurImageUrl(element);

    row.get('url')?.setValue('https://example.com/other-photo.jpg');
    fixture.detectChanges();
    pending.next(lookupResult);
    pending.complete();
    fixture.detectChanges();

    expect(row.get('url')?.value).toBe('https://example.com/other-photo.jpg');
    expect(row.get('attribution')?.value).toBe('');
    expect(row.get('licenseName')?.value).toBe('');
    expect(form.imageLookupResult(0)).toBeNull();
    expect(form.imageCreditLookupMessage(0)).toBe('');
  });

  it('shows the lookup detail message without changing typed credits', () => {
    const { fixture, form, element } = setup(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: '  This photo cannot be verified.  ' },
          }),
      ),
    );
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(openversePage);
    row.get('attribution')?.setValue('Typed author');
    fixture.detectChanges();

    blurImageUrl(element);
    fixture.detectChanges();

    expect(form.imageCreditLookupMessage(0)).toBe('This photo cannot be verified.');
    expect(row.get('attribution')?.value).toBe('Typed author');
  });

  it('skips credit lookup for a loaded photo that already has complete credits', () => {
    const commonsPage = 'https://commons.wikimedia.org/wiki/File:Okapia_johnstoni.jpg';
    const loadedAnimal = {
      id: 12,
      commonName: 'Okapi',
      scientificName: 'Okapia johnstoni',
      iucnStatus: 'endangered',
      habitatTypes: ['forest'],
      rangeRegion: 'DR Congo',
    } as unknown as Animal;
    const lookupImagesCredit = vi.fn(() => of(lookupResult));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter(testRoutes),
        provideAdminRole('tester'),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            getById: vi.fn(() => of(loadedAnimal)),
            getImages: vi.fn(() =>
              of([
                {
                  url: commonsPage,
                  caption: null,
                  attribution: 'Saved author',
                  sourcePageUrl: commonsPage,
                  licenseName: 'CC BY 4.0',
                  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
                  focusX: 40,
                  focusY: 50,
                },
              ]),
            ),
            lookupImagesCredit,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.componentRef.setInput('id', '12');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const row = fixture.componentInstance.imageRows.at(0);

    blurImageUrl(element);
    fixture.detectChanges();

    expect(lookupImagesCredit).not.toHaveBeenCalled();
    expect(row.get('attribution')?.value).toBe('Saved author');
    expect(row.get('licenseName')?.value).toBe('CC BY 4.0');
  });

  it('looks up a loaded photo again when a saved credit is missing', () => {
    const commonsPage = 'https://commons.wikimedia.org/wiki/File:Okapia_johnstoni.jpg';
    const loadedAnimal = {
      id: 12,
      commonName: 'Okapi',
      scientificName: 'Okapia johnstoni',
      iucnStatus: 'endangered',
      habitatTypes: ['forest'],
      rangeRegion: 'DR Congo',
    } as unknown as Animal;
    const lookupImagesCredit = vi.fn(() => of(lookupResult));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter(testRoutes),
        provideAdminRole('tester'),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            getById: vi.fn(() => of(loadedAnimal)),
            getImages: vi.fn(() =>
              of([
                {
                  url: commonsPage,
                  caption: null,
                  attribution: '',
                  sourcePageUrl: commonsPage,
                  licenseName: 'CC BY 4.0',
                  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
                  focusX: 40,
                  focusY: 50,
                },
              ]),
            ),
            lookupImagesCredit,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.componentRef.setInput('id', '12');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    blurImageUrl(element);
    fixture.detectChanges();

    expect(lookupImagesCredit).toHaveBeenCalledOnce();
    expect(lookupImagesCredit).toHaveBeenCalledWith(commonsPage);
    expect(fixture.componentInstance.imageRows.at(0).get('attribution')?.value).toBe(
      lookupResult.attribution,
    );
  });

  it('looks up a loaded photo again when a saved licence URL is missing', () => {
    const commonsPage = 'https://commons.wikimedia.org/wiki/File:Okapia_johnstoni.jpg';
    const loadedAnimal = {
      id: 12,
      commonName: 'Okapi',
      scientificName: 'Okapia johnstoni',
      iucnStatus: 'endangered',
      habitatTypes: ['forest'],
      rangeRegion: 'DR Congo',
    } as unknown as Animal;
    const lookupImagesCredit = vi.fn(() => of(lookupResult));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter(testRoutes),
        provideAdminRole('tester'),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            getById: vi.fn(() => of(loadedAnimal)),
            getImages: vi.fn(() =>
              of([
                {
                  url: commonsPage,
                  caption: null,
                  attribution: 'Saved author',
                  sourcePageUrl: commonsPage,
                  licenseName: 'CC BY 4.0',
                  licenseUrl: '',
                  focusX: 40,
                  focusY: 50,
                },
              ]),
            ),
            lookupImagesCredit,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.componentRef.setInput('id', '12');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const row = fixture.componentInstance.imageRows.at(0);

    blurImageUrl(element);
    fixture.detectChanges();

    expect(lookupImagesCredit).toHaveBeenCalledOnce();
    expect(lookupImagesCredit).toHaveBeenCalledWith(commonsPage);
    expect(row.get('attribution')?.value).toBe('Saved author');
    expect(row.get('licenseName')?.value).toBe(lookupResult.licenseName);
    expect(row.get('licenseUrl')?.value).toBe(lookupResult.licenseUrl);
  });

  it('looks up a loaded photo again when a saved source page is missing', () => {
    const commonsPage = 'https://commons.wikimedia.org/wiki/File:Okapia_johnstoni.jpg';
    const loadedAnimal = {
      id: 12,
      commonName: 'Okapi',
      scientificName: 'Okapia johnstoni',
      iucnStatus: 'endangered',
      habitatTypes: ['forest'],
      rangeRegion: 'DR Congo',
    } as unknown as Animal;
    const lookupImagesCredit = vi.fn(() => of(lookupResult));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter(testRoutes),
        provideAdminRole('tester'),
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            getById: vi.fn(() => of(loadedAnimal)),
            getImages: vi.fn(() =>
              of([
                {
                  url: commonsPage,
                  caption: null,
                  attribution: 'Saved author',
                  sourcePageUrl: '',
                  licenseName: 'CC BY 4.0',
                  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
                  focusX: 40,
                  focusY: 50,
                },
              ]),
            ),
            lookupImagesCredit,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.componentRef.setInput('id', '12');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const row = fixture.componentInstance.imageRows.at(0);

    blurImageUrl(element);
    fixture.detectChanges();

    expect(lookupImagesCredit).toHaveBeenCalledOnce();
    expect(lookupImagesCredit).toHaveBeenCalledWith(commonsPage);
    expect(row.get('attribution')?.value).toBe('Saved author');
    expect(row.get('sourcePageUrl')?.value).toBe(lookupResult.sourcePageUrl);
  });

  it('keeps typed credits when a lookup is rate limited', () => {
    const { fixture, form, element } = setup(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            error: 'Too many requests.',
          }),
      ),
    );
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(openversePage);
    row.get('attribution')?.setValue('Typed author');
    fixture.detectChanges();

    blurImageUrl(element);
    fixture.detectChanges();

    expect(form.imageCreditLookupMessage(0)).not.toBe('');
    expect(element.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      form.imageCreditLookupMessage(0),
    );
    expect(row.get('url')?.value).toBe(openversePage);
    expect(row.get('attribution')?.value).toBe('Typed author');
    expect(row.get('licenseName')?.value).toBe('');
  });

  it('ignores a lookup result that has no resolved photo URL', () => {
    const { fixture, form, element } = setup(of({ ...lookupResult, url: '   ' }));
    const row = form.imageRows.at(0);
    row.get('url')?.setValue(openversePage);
    row.get('attribution')?.setValue('Typed author');
    fixture.detectChanges();

    blurImageUrl(element);
    fixture.detectChanges();

    expect(row.get('url')?.value).toBe(openversePage);
    expect(row.get('attribution')?.value).toBe('Typed author');
    expect(row.get('sourcePageUrl')?.value).toBe('');
    expect(row.get('licenseName')?.value).toBe('');
    expect(form.imageLookupResult(0)).toBeNull();
  });
});

describe('AnimalForm edit loading', () => {
  const loaded = {
    id: 12,
    commonName: 'Okapi',
    scientificName: 'Okapia johnstoni',
    iucnStatus: 'endangered',
    habitatTypes: ['forest'],
    rangeRegion: 'DR Congo',
  } as unknown as Animal;

  function setup(
    getById: () => Observable<Animal>,
    getImages: () => Observable<unknown[]> = () => of([]),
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
            getById: vi.fn(getById),
            getImages: vi.fn(getImages),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.componentRef.setInput('id', '12');
    fixture.detectChanges();
    return {
      fixture,
      form: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement,
    };
  }

  it.each([
    ['the animal', () => throwError(() => new HttpErrorResponse({ status: 500 })), () => of([])],
    ['the photos', () => of(loaded), () => throwError(() => new HttpErrorResponse({ status: 500 }))],
  ] as const)('shows an error when loading %s fails', (_label, getById, getImages) => {
    const { form, element } = setup(getById, getImages);

    expect(form.loadingAnimal()).toBe(false);
    expect(form.error()).toBe('Could not load this animal.');
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not load this animal.',
    );
    expect(form.form.controls.commonName.value).toBe('');
  });
});

const iucnSourceAnimal = (id: number, overrides: Partial<Animal> = {}): Animal =>
  ({
    id,
    commonName: 'Okapi',
    scientificName: 'Okapia johnstoni',
    family: 'Giraffidae',
    taxonomicClass: 'mammal',
    ...emptyMeasurements,
    iucnStatus: 'endangered',
    iucnTaxonId: 22697583,
    iucnStatusSource: 'iucn-red-list',
    iucnAssessmentYear: 2022,
    iucnRedListVersion: '2026-2',
    iucnAssessmentUrl: 'https://www.iucnredlist.org/species/22697583/123456789',
    habitat: 'Forest canopy',
    habitatTypes: ['forest'],
    rangeRegion: 'Central Africa',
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
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
    ...overrides,
  }) as Animal;

describe('AnimalForm IUCN Red List source', () => {
  async function setup(id?: string, animals: Animal[] = [iucnSourceAnimal(1)]) {
    const create = vi.fn((_animal: NewAnimal) => of(iucnSourceAnimal(2)));
    const update = vi.fn((_id: number, _animal: NewAnimal) => of(animals[0]));
    const service = {
      getAll: vi.fn(() => of([])),
      getById: vi.fn((animalId: number) => of(animals.find((animal) => animal.id === animalId)!)),
      getImages: vi.fn(() => of([])),
      create,
      update,
    };
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [provideRouter(testRoutes), { provide: AnimalService, useValue: service }],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const form = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    const sourceHint = () =>
      Array.from(element.querySelectorAll<HTMLElement>('.hint')).find((hint) =>
        hint.textContent?.includes('From the IUCN Red List'),
      );
    return { fixture, form, service, sourceHint };
  }

  it('shows the source and assessment year for a Red List animal', async () => {
    const { sourceHint } = await setup('1');

    expect(sourceHint()?.textContent?.trim()).toBe(
      'From the IUCN Red List (assessed 2022). It is refreshed when you save, so a typed change will be replaced.',
    );
  });

  it('shows the shorter source note when the assessment year is unknown', async () => {
    const animal = iucnSourceAnimal(1, { iucnAssessmentYear: null });
    const { sourceHint } = await setup('1', [animal]);

    expect(sourceHint()?.textContent?.trim()).toBe(
      'From the IUCN Red List. It is refreshed when you save, so a typed change will be replaced.',
    );
  });

  it('does not show the source note for another status source', async () => {
    const animal = iucnSourceAnimal(1, { iucnStatusSource: 'manual' });
    const { sourceHint } = await setup('1', [animal]);

    expect(sourceHint()).toBeUndefined();
  });

  it('clears the source note when a different animal is loaded or the form resets', async () => {
    const first = iucnSourceAnimal(1);
    const second = iucnSourceAnimal(2, { iucnStatusSource: 'manual' });
    const { fixture, form, sourceHint } = await setup('1', [first, second]);

    expect(sourceHint()).toBeDefined();
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(sourceHint()).toBeUndefined();

    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(sourceHint()).toBeDefined();
    form.addAnother();
    fixture.detectChanges();
    expect(sourceHint()).toBeUndefined();
  });

  it('keeps read-only IUCN metadata out of the create payload', async () => {
    const { form, service } = await setup();
    form.form.patchValue({ commonName: 'Okapi', taxonomicClass: 'mammal' });
    makeFormValid(form);
    form.submit();

    expect(service.create).toHaveBeenCalledOnce();
    expect(Object.keys(service.create.mock.calls[0][0]).sort()).toEqual(
      [
        'commonName',
        'scientificName',
        'family',
        'taxonomicClass',
        'lengthMmMin',
        'lengthMmMax',
        'wingspanMmMin',
        'wingspanMmMax',
        'legSpanMmMin',
        'legSpanMmMax',
        'heightMmMin',
        'heightMmMax',
        'weightGramsMin',
        'weightGramsMax',
        'lifespanMonthsMin',
        'lifespanMonthsMax',
        'iucnStatus',
        'iucnTaxonId',
        'habitatTypes',
        'unknownFacts',
        'rangeRegion',
        'rangeKind',
        'profile',
        'sourceUrl',
        'images',
      ].sort(),
    );
  });

  it('keeps read-only IUCN metadata out of the update payload', async () => {
    const { form, service } = await setup('1');
    makeFormValid(form);
    form.submit();

    expect(service.update).toHaveBeenCalledOnce();
    expect(Object.keys(service.update.mock.calls[0][1]).sort()).toEqual(
      [
        'commonName',
        'scientificName',
        'family',
        'taxonomicClass',
        'lengthMmMin',
        'lengthMmMax',
        'wingspanMmMin',
        'wingspanMmMax',
        'legSpanMmMin',
        'legSpanMmMax',
        'heightMmMin',
        'heightMmMax',
        'weightGramsMin',
        'weightGramsMax',
        'lifespanMonthsMin',
        'lifespanMonthsMax',
        'iucnStatus',
        'iucnTaxonId',
        'habitatTypes',
        'unknownFacts',
        'rangeRegion',
        'rangeKind',
        'profile',
        'sourceUrl',
        'images',
      ].sort(),
    );
  });
});

describe('AnimalForm form options', () => {
  function setup(get: () => Observable<unknown>) {
    const create = vi.fn(() => of({ id: 1 }));
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideAdminRole('tester'),
        provideRouter([{ path: 'animals/:id', redirectTo: '/' }]),
        {
          provide: FormOptionsService,
          useValue: {
            isConfigured: true,
            get,
            getEndemicPlaces: () => of([]),
          },
        },
        {
          provide: AnimalService,
          useValue: {
            getAll: vi.fn(() => of([])),
            create,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalForm);
    fixture.detectChanges();
    return { fixture, form: fixture.componentInstance, create };
  }

  it.each([
    ['a failed request', () => throwError(() => new Error('unavailable'))],
    ['an empty configured response', () => of(null)],
  ] as const)('blocks saving when form options return %s', (_label, get) => {
    const { fixture, form, create } = setup(get);
    const element = fixture.nativeElement as HTMLElement;

    expect(form.formOptionsError()).toBe(true);
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      "Couldn't load the form lists. Reload the page.",
    );
    expect(element.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);

    makeFormValid(form);
    form.submit();
    fixture.detectChanges();

    expect(create).not.toHaveBeenCalled();
    expect(form.error()).toBe("Couldn't load the form lists. Reload the page.");
  });

  it('blocks saving while the form lists are still loading', () => {
    const options = new Subject<unknown>();
    const { fixture, form, create } = setup(() => options);
    const element = fixture.nativeElement as HTMLElement;

    expect(form.formOptionsLoading()).toBe(true);
    expect(element.textContent).toContain('Loading form options...');
    expect(element.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);

    makeFormValid(form);
    form.submit();
    fixture.detectChanges();

    expect(create).not.toHaveBeenCalled();
    expect(form.error()).toBe("Couldn't load the form lists. Reload the page.");
  });
});
