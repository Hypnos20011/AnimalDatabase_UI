import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { WikipediaImport } from '../animal-model/wikipedia-import.model';
import { AnimalService } from '../shared/animal.service';
import { AnimalForm } from './animal-form';
import { provideFormOptions } from './animal-form-test-support';

type SetupOptions = {
  create?: () => Observable<unknown>;
  update?: () => Observable<unknown>;
  animal?: Animal;
  importData?: WikipediaImport;
};

function setup(options: SetupOptions = {}) {
  const animal = options.animal;
  const create = vi.fn(() => options.create?.() ?? of({ id: 1, status: 'approved' }));
  const update = vi.fn(() => options.update?.() ?? of(animal));
  const importFromWikipedia = vi.fn(() => of(options.importData ?? ({} as WikipediaImport)));
  const service = {
    getAll: vi.fn(() => of([])),
    getById: vi.fn(() => of(animal)),
    getImages: vi.fn(() => of([])),
    create,
    update,
    importFromWikipedia,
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
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  if (animal) fixture.componentRef.setInput('id', String(animal.id));
  fixture.detectChanges();
  const form = fixture.componentInstance;
  const value = form.form.getRawValue();
  form.form.patchValue({
    commonName: value.commonName?.trim() ? value.commonName : 'Test animal',
    iucnStatus: value.iucnStatus?.trim() ? value.iucnStatus : 'least concern',
    habitatTypes: value.habitatTypes?.length ? value.habitatTypes : ['forest'],
    rangeRegion: value.rangeRegion?.trim() ? value.rangeRegion : 'Worldwide',
  });
  return { fixture, form, create, update, importFromWikipedia };
}

function setWarning(form: AnimalForm): void {
  form.form.patchValue({ taxonomicClass: 'mammal', lifespanMax: 250, lifespanUnit: 'year' });
}

describe('AnimalForm plausibility confirmation', () => {
  it('saves clean data immediately without opening a panel', () => {
    const { fixture, form, create } = setup();

    form.submit();
    fixture.detectChanges();

    expect(create).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('asks before saving a warning and saves the canonical value after Yes', () => {
    const { fixture, form, create } = setup();
    setWarning(form);

    form.submit();
    fixture.detectChanges();

    const panel = fixture.nativeElement.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(create).not.toHaveBeenCalled();
    expect(panel).not.toBeNull();
    expect(panel.textContent).toContain('Did you mean to write 250 years');
    expect(document.activeElement).toBe(panel);

    form.answerYes();
    expect(create).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ lifespanMonthsMax: 3000 }));
  });

  it('returns to the warned field and selects its value after No', () => {
    const { fixture, form, create } = setup();
    setWarning(form);
    form.submit();
    fixture.detectChanges();

    form.answerNo();
    fixture.detectChanges();

    const lifespan = fixture.nativeElement.querySelector(
      '[data-control-name="lifespanMax"]',
    ) as HTMLInputElement;
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();
    expect(create).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(lifespan);
    expect(lifespan.type).toBe('text');
    expect(lifespan.inputMode).toBe('decimal');
  });

  it('queues multiple warnings and only asks again about unanswered values', () => {
    const { fixture, form, create } = setup();
    setWarning(form);
    form.form.controls.rangeRegion.setValue('February and March 3');
    form.submit();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Question 1 of 2');
    form.answerYes();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Question 2 of 2');
    expect(create).not.toHaveBeenCalled();

    form.answerNo();
    fixture.detectChanges();
    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('[formControlName="rangeRegion"]'),
    );
    form.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Question 1 of 2');
    expect(fixture.nativeElement.textContent).toContain('February and March');
    form.answerYes();
    expect(create).toHaveBeenCalledOnce();
  });

  it('saves after confirming every warning in the queue', () => {
    const { fixture, form, create } = setup();
    setWarning(form);
    form.form.controls.rangeRegion.setValue('February and March 3');

    form.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Question 1 of 2');

    form.answerYes();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Question 2 of 2');
    expect(create).not.toHaveBeenCalled();

    form.answerYes();
    fixture.detectChanges();

    expect(create).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('closes the confirmation panel when a form value changes', () => {
    const { fixture, form, create } = setup();
    setWarning(form);
    form.submit();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).not.toBeNull();

    form.form.controls.lifespanMax.setValue(251);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps confirmations after a failed save so they are not asked twice', () => {
    const { fixture, form, create } = setup({
      create: () => throwError(() => new Error('save failed')),
    });
    setWarning(form);
    form.submit();
    fixture.detectChanges();
    form.answerYes();
    fixture.detectChanges();

    expect(create).toHaveBeenCalledOnce();
    expect(form.error()).not.toBe('');
    expect(form.review()).toBeNull();

    form.submit();
    fixture.detectChanges();
    expect(create).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('recomputes warnings after a value changes while the panel is open', () => {
    const { fixture, form, create } = setup();
    setWarning(form);
    form.submit();
    fixture.detectChanges();

    form.answerNo();
    form.form.controls.lifespanMax.setValue(25);
    fixture.detectChanges();
    form.submit();
    fixture.detectChanges();

    expect(create).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('does not ask again for an unchanged warning loaded from an animal', () => {
    const animal = {
      id: 4,
      commonName: 'Fish',
      taxonomicClass: 'fish',
      lengthMmMin: null,
      lengthMmMax: null,
      heightMmMin: null,
      heightMmMax: null,
      weightGramsMin: null,
      weightGramsMax: null,
      lifespanMonthsMin: null,
      lifespanMonthsMax: 1560,
    } as Animal;
    const { fixture, form, update } = setup({ animal });

    form.submit();
    fixture.detectChanges();
    expect(update).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();

    form.form.controls.lifespanUnit.setValue('month');
    form.changeUnit('lifespan');
    form.form.controls.lifespanMax.setValue(1700);
    form.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')?.textContent).toContain(
      '1700 months',
    );
  });

  it('does not ask again after changing the display unit without changing canonical values', () => {
    const animal = {
      id: 4,
      commonName: 'Fish',
      taxonomicClass: 'fish',
      lengthMmMin: null,
      lengthMmMax: null,
      heightMmMin: null,
      heightMmMax: null,
      weightGramsMin: null,
      weightGramsMax: null,
      lifespanMonthsMin: null,
      lifespanMonthsMax: 1560,
    } as Animal;
    const { fixture, form, update } = setup({ animal });

    form.submit();
    fixture.detectChanges();
    expect(update).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();

    form.form.controls.lifespanUnit.setValue('month');
    form.changeUnit('lifespan');
    expect(form.form.controls.lifespanMax.value).toBe(1560);

    form.submit();
    fixture.detectChanges();

    expect(update).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('shows lifespan hints without blocking', () => {
    const { fixture, form, create } = setup();
    form.form.patchValue({
      taxonomicClass: 'mammal',
      lifespanMax: 20.83333333,
      lifespanUnit: 'month',
    });
    form.changeUnit('lifespan');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('20.8 years');
    form.submit();
    expect(create).toHaveBeenCalledOnce();
    expect(form.review()).toBeNull();
  });

  it('shows missing-value hints after an import without blocking save', () => {
    const imported = setup({
      importData: {
        commonName: 'Imported animal',
        taxonomicClass: 'mammal',
        habitat: 'forest',
        suggestedHabitatTypes: [],
        rangeRegion: 'Central America',
      } as unknown as WikipediaImport,
    });
    imported.form.wikiUrl.set('Imported animal');
    imported.form.importFromWikipedia();
    imported.fixture.detectChanges();
    expect(imported.fixture.nativeElement.textContent).toContain(
      'The import did not find: weight, length, lifespan.',
    );
    imported.form.submit();
    expect(imported.create).toHaveBeenCalledOnce();
    expect(imported.form.review()).toBeNull();
  });

  it('does not request range or habitat text that Wikipedia imports do not provide', () => {
    const imported = setup({
      importData: {
        commonName: 'Imported animal',
        taxonomicClass: 'mammal',
        habitat: 'Forest',
        suggestedHabitatTypes: [],
        rangeRegion: 'Central America',
      } as unknown as WikipediaImport,
    });
    imported.form.form.controls.habitatTypes.setValue([]);
    imported.form.form.controls.rangeRegion.setValue('');
    imported.form.wikiUrl.set('Imported animal');
    imported.form.importFromWikipedia();
    imported.fixture.detectChanges();

    expect(imported.form.form.controls.habitatTypes.value).toEqual([]);
    expect(imported.form.form.controls.rangeRegion.value).toBe('');
    expect(imported.fixture.nativeElement.textContent).not.toContain('habitat types');
    expect(imported.fixture.nativeElement.textContent).not.toContain('range.');
  });

  it('keeps hard validation errors blocking and does not open the confirmation panel', () => {
    const { fixture, form, create } = setup();
    form.form.patchValue({ weightMin: 10, weightMax: 5 });

    form.submit();
    fixture.detectChanges();

    expect(create).not.toHaveBeenCalled();
    expect(form.review()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'Enter a valid range; the minimum must not exceed the maximum.',
    );
  });

  it('resets the panel, confirmations, and import hints for another animal', () => {
    const { fixture, form, create } = setup({
      create: () => throwError(() => new Error('save failed')),
      importData: {
        commonName: 'Imported animal',
        taxonomicClass: 'mammal',
        habitat: 'forest',
        suggestedHabitatTypes: [],
        rangeRegion: 'Central America',
      } as unknown as WikipediaImport,
    });
    form.wikiUrl.set('Imported animal');
    form.importFromWikipedia();
    form.form.controls.lifespanMax.setValue(250);
    form.submit();
    fixture.detectChanges();
    form.answerYes();
    fixture.detectChanges();
    expect(create).toHaveBeenCalledOnce();
    expect(form.review()).toBeNull();

    form.addAnother();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('The import did not find:');
    form.form.patchValue({
      commonName: 'Test animal',
      iucnStatus: 'least concern',
      taxonomicClass: 'mammal',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
      lifespanMax: 250,
    });
    form.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).not.toBeNull();
  });

  it('treats Escape in the panel like No', () => {
    const { fixture, form } = setup();
    setWarning(form);
    form.submit();
    fixture.detectChanges();

    const panel = fixture.nativeElement.querySelector('.plausibility-panel') as HTMLElement;
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(form.review()).toBeNull();
    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('[data-control-name="lifespanMax"]'),
    );
  });
});
