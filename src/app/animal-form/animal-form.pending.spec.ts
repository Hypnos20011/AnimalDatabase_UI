import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AnimalForm } from './animal-form';
import { Animal } from '../animal-model/animal.model';
import { WikipediaImport } from '../animal-model/wikipedia-import.model';
import { AnimalService } from '../shared/animal.service';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { provideFormOptions } from './animal-form-test-support';

describe('AnimalForm pending submission', () => {
  const animal = {
    id: 1,
    commonName: 'Okapi',
    lengthMmMin: null,
    lengthMmMax: null,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    rangeRegion: null,
    dangerLevel: null,
    activityPattern: null,
    skittishness: null,
    handlingOk: null,
    rangeKind: null,
  } as Animal;
  const pending = { ...animal, status: 'pending' as const };
  const approved = { ...animal, status: 'approved' as const };
  const importData = {
    commonName: 'Okapi',
    scientificName: 'Okapia johnstoni',
    imageUrl: 'https://example.com/okapi.jpg',
    attribution: null,
    sourcePageUrl: null,
    licenseName: null,
    licenseUrl: null,
    warnings: ['Warning'],
    lengthMmMin: null,
    lengthMmMax: null,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    suggestedHabitatTypes: [],
  } as unknown as WikipediaImport;

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  afterEach(() => localStorage.clear());

  function setup(createResult: Observable<Animal> = of(pending), id?: string) {
    const service = {
      getAll: vi.fn(() => of([])),
      getById: vi.fn(() => of(approved)),
      getImages: vi.fn(() => of([])),
      create: vi.fn(() => createResult),
      update: vi.fn(() => of(pending)),
      importFromWikipedia: vi.fn(() => of(importData)),
    };
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideFormOptions(),
        provideRouter([]),
        { provide: AnimalService, useValue: service },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const invalidate = vi.spyOn(TestBed.inject(AnimalCatalogService), 'invalidate');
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
      element: fixture.nativeElement as HTMLElement,
      service,
      navigate,
      invalidate,
    };
  }

  it('shows the pending confirmation without navigating', () => {
    const { fixture, form, element, navigate } = setup();
    form.form.controls.commonName.setValue('Okapi');
    form.submit();
    fixture.detectChanges();

    expect(navigate).not.toHaveBeenCalled();
    expect(form.saving()).toBe(false);
    expect(element.querySelector('form')).toBeNull();
    expect(element.querySelector('.wiki-import')).toBeNull();
    expect(element.querySelector('.submitted h2')?.textContent).toBe(
      'Thanks, your animal was submitted',
    );
    expect(element.textContent).toContain(
      'Okapi is waiting for admin approval. It will appear on the site once it is approved.',
    );
    expect(element.querySelector('.submitted-icon')?.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('.submitted-actions .btn-primary')?.textContent).toContain(
      'Add another animal',
    );
    expect(element.querySelector('.submitted-actions a')?.textContent).toContain('Back to list');
    expect(element.querySelector('.submitted-actions a')?.getAttribute('href')).toBe('/animals');
  });

  it('submits the marker-only fun-fact profile unchanged', () => {
    const { form, service } = setup(of(approved));
    expect(form.form.controls.profile.value).toBe('\n\nFun fact: ');

    form.submit();

    expect(service.create).toHaveBeenCalledWith(
      expect.objectContaining({ profile: '\n\nFun fact: ' }),
    );
  });

  it('starts another submission with default values and clears import and image state', () => {
    const { fixture, form, element, service } = setup();
    form.wikiUrl.set('Okapi');
    form.importFromWikipedia();
    form.form.controls.weightUnit.setValue('g');
    form.changeUnit('weight');
    form.form.controls.weightMin.setValue(20);
    form.form.markAllAsTouched();
    form.form.markAsDirty();
    form.addImageRow();
    form.imageRows.at(0).patchValue({ focusX: 50, focusY: 50 });
    form.imageRows.at(1).get('url')?.setValue('https://example.com/second.jpg');
    form.imageRows.at(1).patchValue({ focusX: 50, focusY: 50 });
    form.markPreviewFailed('https://example.com/okapi.jpg');
    form.error.set('old error');
    form.importError.set('old import error');
    form.submit();
    fixture.detectChanges();
    (element.querySelector('.submitted-actions .btn-primary') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(element.querySelector('form')).not.toBeNull();
    expect(form.form.controls.commonName.value).toBe('');
    expect(form.form.controls.scientificName.value).toBe('');
    expect(form.form.controls.iucnStatus.value).toBe('');
    expect(form.form.controls.iucnStatus.invalid).toBe(true);
    expect(form.form.controls.weightMin.value).toBeNull();
    expect(form.form.controls.weightUnit.value).toBe('kg');
    expect(form.form.controls.iucnStatus.enabled).toBe(true);
    expect(form.form.pristine).toBe(true);
    expect(form.form.untouched).toBe(true);
    expect(form.imageRows.length).toBe(1);
    expect(form.imageRows.at(0).value).toEqual({
      url: '',
      attribution: '',
      sourcePageUrl: '',
      licenseName: '',
      licenseUrl: '',
      focusX: null,
      focusY: null,
    });
    expect(form.wikiUrl()).toBe('');
    expect(form.importMessage()).toBe('');
    expect(form.importError()).toBe('');
    expect(form.importWarnings()).toEqual([]);
    expect(form.error()).toBe('');
    expect(form.previewFailed('https://example.com/okapi.jpg')).toBe(false);

    form.form.controls.scientificName.setValue('Okapia johnstoni');
    service.importFromWikipedia.mockReturnValueOnce(
      of({
        ...importData,
        commonName: null,
        scientificName: null,
        imageUrl: null,
        warnings: [],
      }),
    );
    form.wikiUrl.set('Second');
    form.importFromWikipedia();
    expect(form.form.controls.scientificName.value).toBe('Okapia johnstoni');
    form.form.patchValue({
      commonName: 'Second',
      iucnStatus: 'least concern',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
    });
    form.form.controls.weightMin.setValue(0.002);
    form.form.controls.weightUnit.setValue('g');
    form.changeUnit('weight');
    expect(form.form.controls.weightMin.value).toBe(2);
    form.submit();
    fixture.detectChanges();
    expect(service.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ commonName: 'Second', images: [] }),
    );
    expect(service.create).toHaveBeenLastCalledWith(expect.objectContaining({ weightGramsMin: 2 }));
    expect(element.textContent).toContain('Thanks, your animal was submitted');
  });

  it('ignores a Wikipedia lookup still in flight when starting another submission', () => {
    const { fixture, form, element, service } = setup();
    const lookup = new Subject<WikipediaImport>();
    service.importFromWikipedia.mockReturnValue(lookup);
    form.wikiUrl.set('Okapi');
    form.importFromWikipedia();
    form.form.controls.commonName.setValue('Okapi');
    form.submit();
    fixture.detectChanges();
    (element.querySelector('button') as HTMLButtonElement).click();
    lookup.next(importData);
    fixture.detectChanges();

    expect(form.form.controls.commonName.value).toBe('');
    expect(form.imageRows.at(0).get('url')?.value).toBe('');
    expect(form.importing()).toBe(false);
    expect(form.importMessage()).toBe('');
  });

  it('ignores a Wikipedia lookup still in flight when adding another animal', () => {
    const { fixture, form, service } = setup();
    const lookup = new Subject<WikipediaImport>();
    service.importFromWikipedia.mockReturnValue(lookup);
    form.wikiUrl.set('Okapi');
    form.importFromWikipedia();
    form.addAnother();
    lookup.next(importData);
    fixture.detectChanges();

    expect(form.form.controls.commonName.value).toBe('');
    expect(form.imageRows.at(0).get('url')?.value).toBe('');
    expect(form.importing()).toBe(false);
    expect(form.importMessage()).toBe('');
    expect(form.wikiUrl()).toBe('');
  });

  it('ignores a Wikipedia lookup still in flight when saving', () => {
    const create = new Subject<Animal>();
    const { fixture, form, service } = setup(create);
    const lookup = new Subject<WikipediaImport>();
    service.importFromWikipedia.mockReturnValue(lookup);
    form.wikiUrl.set('Okapi');
    form.importFromWikipedia();
    form.submit();
    lookup.next(importData);
    fixture.detectChanges();

    expect(service.create).toHaveBeenCalledOnce();
    expect(form.form.controls.scientificName.value).toBe('');
    expect(form.imageRows.at(0).get('url')?.value).toBe('');
    expect(form.importing()).toBe(false);
    expect(form.importMessage()).toBe('');
    create.next(pending);
    fixture.detectChanges();
    expect(form.submittedPending()?.commonName).toBe('Okapi');
  });

  it('navigates with the animal returned by an approved create', () => {
    const returnedAnimal = {
      ...approved,
      iucnStatus: 'endangered',
      iucnStatusSource: 'iucn-red-list',
      iucnAssessmentYear: 2022,
      iucnRedListVersion: '2026-2',
    } as Animal;
    const { form, navigate } = setup(of(returnedAnimal));
    form.form.controls.commonName.setValue('Okapi');
    form.submit();
    expect(navigate).toHaveBeenCalledWith(['/animals', 1], {
      replaceUrl: true,
      state: { animal: returnedAnimal },
    });
  });

  it('waits for the create response before navigating', () => {
    const response = new Subject<Animal>();
    const { form, navigate } = setup(response);
    form.form.controls.commonName.setValue('Okapi');
    form.submit();

    expect(navigate).not.toHaveBeenCalled();

    response.next(approved);
    expect(navigate).toHaveBeenCalledWith(['/animals', 1], {
      replaceUrl: true,
      state: { animal: approved },
    });
  });

  it.each([undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY, '1'])(
    'falls back to the list for an unusable create ID (%p)',
    (id) => {
      const result = id === undefined ? { status: 'approved' } : { ...approved, id };
      const { form, navigate } = setup(of(result as unknown as Animal));
      form.form.controls.commonName.setValue('Okapi');
      form.submit();
      expect(navigate).toHaveBeenCalledWith(['/animals'], { replaceUrl: true });
    },
  );

  it('preserves edit navigation even if the response is pending', () => {
    const { form, service, navigate } = setup(of(pending), '1');
    form.submit();
    expect(service.update).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith(['/animals', '1'], {
      replaceUrl: true,
      state: { animal: pending },
    });
  });

  it('uses the English access denied message for a 403 instead of the server body', () => {
    const { fixture, form, element, navigate } = setup(
      throwError(() => new HttpErrorResponse({ status: 403, error: 'Server message' })),
    );
    form.form.controls.commonName.setValue('Okapi');
    form.submit();
    fixture.detectChanges();
    expect(form.error()).toBe('You do not have permission to perform this action.');
    expect(element.querySelector('.field-error')?.textContent?.trim()).toBe(
      'You do not have permission to perform this action.',
    );
    expect(form.saving()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('uses the access denied message when an edit is forbidden', () => {
    const { form, service, navigate } = setup(of(pending), '1');
    service.update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 403 })));
    form.submit();
    expect(form.error()).toBe('You do not have permission to perform this action.');
    expect(form.saving()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('preserves other server errors', () => {
    const { form, navigate } = setup(
      throwError(() => new HttpErrorResponse({ status: 400, error: 'Bad request' })),
    );
    form.form.controls.commonName.setValue('Okapi');
    form.submit();
    expect(form.error()).toBe('Bad request');
    expect(form.saving()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('invalidates the public catalog after a pending create', () => {
    const { form, invalidate } = setup();
    form.form.controls.commonName.setValue('Okapi');
    form.submit();

    expect(invalidate).toHaveBeenCalledOnce();
  });

  it('invalidates the public catalog after an approved create', () => {
    const { form, invalidate } = setup(of(approved));
    form.form.controls.commonName.setValue('Okapi');
    form.submit();

    expect(invalidate).toHaveBeenCalledOnce();
  });

  it('invalidates the public catalog after an edit', () => {
    const { form, service, invalidate } = setup(of(pending), '1');
    form.submit();

    expect(service.update).toHaveBeenCalledOnce();
    expect(invalidate).toHaveBeenCalledOnce();
  });

  it('does not invalidate the public catalog when a save fails', () => {
    const { form, invalidate, navigate } = setup(
      throwError(() => new HttpErrorResponse({ status: 400, error: 'Bad request' })),
    );
    form.form.controls.commonName.setValue('Okapi');
    form.submit();

    expect(invalidate).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});
