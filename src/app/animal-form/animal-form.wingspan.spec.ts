import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { AnimalForm } from './animal-form';
import { provideFormOptions } from './animal-form-test-support';

function setup(animal?: Animal, pending = false) {
  const create = vi.fn(() =>
    of({ id: 1, commonName: 'Test animal', status: pending ? 'pending' : 'approved' }),
  );
  const update = vi.fn(() => of(animal));
  const service = {
    getAll: vi.fn(() => of([])),
    getById: vi.fn(() => of(animal)),
    getImages: vi.fn(() => of([])),
    create,
    update,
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
    habitat: value.habitat?.trim() ? value.habitat : 'Forest canopy',
    habitatTypes: value.habitatTypes?.length ? value.habitatTypes : ['forest'],
    rangeRegion: value.rangeRegion?.trim() ? value.rangeRegion : 'Worldwide',
  });
  const element = fixture.nativeElement as HTMLElement;
  const wingspan = () => element.querySelector<HTMLInputElement>('[aria-label="Wingspan maximum"]');
  return { fixture, form, element, wingspan, create, update, service };
}

function editAnimal(min: number | null, max: number | null, taxonomicClass = 'bird'): Animal {
  return {
    id: 42,
    commonName: 'Test animal',
    taxonomicClass,
    lengthMmMin: null,
    lengthMmMax: null,
    wingspanMmMin: min,
    wingspanMmMax: max,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
  } as Animal;
}

describe('AnimalForm wingspan', () => {
  it.each([
    { animalClass: '', visible: false },
    { animalClass: 'bird', visible: true },
    { animalClass: 'invertebrate', visible: true },
    { animalClass: '  BiRd  ', visible: true },
    { animalClass: 'mammal', visible: false },
    { animalClass: 'fish', visible: false },
  ])('offers the fact only for eligible class $animalClass', ({ animalClass, visible }) => {
    const { fixture, form, wingspan } = setup();
    form.form.controls.taxonomicClass.setValue(animalClass);
    fixture.detectChanges();
    expect(form.addableFacts().includes('wingspan')).toBe(visible);
    expect(wingspan()).toBeNull();
    if (visible) {
      form.addMeasurement('wingspan');
      fixture.detectChanges();
      expect(wingspan()).not.toBeNull();
    }
  });

  it.each([
    { wingspanMin: 0, wingspanMax: null },
    { wingspanMin: null, wingspanMax: 12 },
  ])('preserves a populated endpoint when changing to a non-winged class', (values) => {
    const { fixture, form, wingspan } = setup();
    form.form.patchValue({ taxonomicClass: 'bird', ...values });
    fixture.detectChanges();
    form.form.controls.taxonomicClass.setValue('mammal');
    fixture.detectChanges();
    expect(wingspan()).not.toBeNull();
    expect(form.form.getRawValue()).toEqual(expect.objectContaining(values));
    form.form.patchValue({ wingspanMin: null, wingspanMax: null });
    fixture.detectChanges();
    expect(wingspan()).not.toBeNull();
    form.removeMeasurement('wingspan');
    fixture.detectChanges();
    expect(wingspan()).toBeNull();
  });

  it.each([
    { unit: 'cm' as const, min: 12.5, max: 25, minMm: 125, maxMm: 250 },
    { unit: 'm' as const, min: 0.125, max: 0.25, minMm: 125, maxMm: 250 },
    { unit: 'mm' as const, min: 0, max: null, minMm: 0, maxMm: null },
  ])('saves $unit values in canonical millimetres', ({ unit, min, max, minMm, maxMm }) => {
    const { form, create } = setup();
    form.form.controls.wingspanUnit.setValue(unit);
    form.changeUnit('wingspan');
    form.form.patchValue({ taxonomicClass: 'bird', wingspanMin: min, wingspanMax: max });
    form.submit();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ wingspanMmMin: minMm, wingspanMmMax: maxMm }),
    );
  });

  it('converts rendered unit changes without losing either endpoint or canonical values', () => {
    const { fixture, form, element, create } = setup();
    form.form.patchValue({ taxonomicClass: 'bird', wingspanMin: 125, wingspanMax: 250 });
    fixture.detectChanges();
    const select = element.querySelector<HTMLSelectElement>('[aria-label="Wingspan unit"]')!;
    select.value = 'm';
    select.dispatchEvent(new Event('change'));
    expect(form.form.controls.wingspanMin.value).toBe(1.25);
    expect(form.form.controls.wingspanMax.value).toBe(2.5);
    select.value = 'mm';
    select.dispatchEvent(new Event('change'));
    expect(form.form.controls.wingspanMin.value).toBe(1250);
    expect(form.form.controls.wingspanMax.value).toBe(2500);
    form.submit();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ wingspanMmMin: 1250, wingspanMmMax: 2500 }),
    );
  });

  it('keeps an empty endpoint empty when changing units', () => {
    const { form, create } = setup();
    form.form.patchValue({ taxonomicClass: 'bird', wingspanMax: 250 });
    form.form.controls.wingspanUnit.setValue('m');
    form.changeUnit('wingspan');
    expect(form.form.controls.wingspanMin.value).toBeNull();
    expect(form.form.controls.wingspanMax.value).toBe(2.5);
    form.submit();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ wingspanMmMin: null, wingspanMmMax: 2500 }),
    );
  });

  it.each([
    { min: null, max: 9, unit: 'mm', displayMin: null, displayMax: 9 },
    { min: 10, max: 999, unit: 'cm', displayMin: 1, displayMax: 99.9 },
    { min: 500, max: 2000, unit: 'm', displayMin: 0.5, displayMax: 2 },
  ])(
    'loads edit values in $unit and saves unchanged millimetres',
    ({ min, max, unit, displayMin, displayMax }) => {
      const { form, update, service } = setup(editAnimal(min, max));
      expect(service.getById).toHaveBeenCalledWith(42);
      expect(service.getImages).toHaveBeenCalledWith(42);
      expect(form.form.getRawValue()).toEqual(
        expect.objectContaining({
          wingspanUnit: unit,
          wingspanMin: displayMin,
          wingspanMax: displayMax,
        }),
      );
      form.submit();
      expect(update).toHaveBeenCalledWith(
        42,
        expect.objectContaining({ wingspanMmMin: min, wingspanMmMax: max }),
      );
    },
  );

  it('uses the loaded unit as the origin of a subsequent unit change', () => {
    const { form, update } = setup(editAnimal(500, 2000));
    form.form.controls.wingspanUnit.setValue('cm');
    form.changeUnit('wingspan');
    expect(form.form.controls.wingspanMin.value).toBe(50);
    expect(form.form.controls.wingspanMax.value).toBe(200);
    form.submit();
    expect(update).toHaveBeenCalledWith(
      42,
      expect.objectContaining({ wingspanMmMin: 500, wingspanMmMax: 2000 }),
    );
  });

  it('shows and preserves existing wingspan for a non-winged edit', () => {
    const { fixture, form, wingspan, update } = setup(editAnimal(null, 500, 'mammal'));
    fixture.detectChanges();
    expect(wingspan()).not.toBeNull();
    form.submit();
    expect(update).toHaveBeenCalledWith(
      42,
      expect.objectContaining({ wingspanMmMin: null, wingspanMmMax: 500 }),
    );
  });

  it('asks again when an existing warning changes during edit', () => {
    const { form, update } = setup(editAnimal(null, 5000));
    form.form.controls.wingspanMax.setValue(6);
    form.submit();
    expect(update).not.toHaveBeenCalled();
    expect(form.currentReviewWarning()?.code).toBe('wingspanOutOfRange');
    form.answerYes();
    expect(update).toHaveBeenCalledWith(42, expect.objectContaining({ wingspanMmMax: 6000 }));
  });

  it('blocks negative, excessive and reversed ranges while accepting equal and partial ranges', () => {
    const { fixture, form, element, create } = setup();
    form.form.controls.taxonomicClass.setValue('bird');
    const min = form.form.controls.wingspanMin;
    const max = form.form.controls.wingspanMax;
    min.setValue(-1);
    form.submit();
    expect(min.hasError('min')).toBe(true);
    expect(create).not.toHaveBeenCalled();
    min.setValue(null);
    max.setValue(1000000);
    form.submit();
    expect(max.hasError('max')).toBe(true);
    expect(create).not.toHaveBeenCalled();
    max.setValue(20);
    min.setValue(30);
    form.submit();
    fixture.detectChanges();
    expect(form.rangeReversed('wingspanMin')).toBe(true);
    expect(element.textContent).toContain(
      'Enter a valid range; the minimum must not exceed the maximum.',
    );
    expect(create).not.toHaveBeenCalled();
    min.setValue(20);
    expect(form.form.valid).toBe(true);
    min.setValue(null);
    expect(form.form.valid).toBe(true);
  });

  it('enforces the canonical maximum and rejects positive values too small to store', () => {
    const { fixture, form, element, create } = setup();
    form.form.controls.taxonomicClass.setValue('bird');
    form.form.controls.wingspanUnit.setValue('mm');
    form.changeUnit('wingspan');
    const max = form.form.controls.wingspanMax;
    max.setValue(9999999.99);
    expect(max.valid).toBe(true);
    max.setValue(10000000);
    expect(max.hasError('max')).toBe(true);
    max.setValue(0.004);
    form.submit();
    fixture.detectChanges();
    expect(max.hasError('tooSmallToStore')).toBe(true);
    expect(element.textContent).toContain('Too small to store; use a smaller unit.');
    expect(create).not.toHaveBeenCalled();
    max.setValue(0.005);
    expect(max.valid).toBe(true);
  });

  it('asks before saving an unusually large wingspan and saves after Yes', () => {
    const { fixture, form, element, create } = setup();
    form.form.patchValue({ taxonomicClass: 'bird', wingspanMax: 500 });
    form.submit();
    fixture.detectChanges();
    expect(create).not.toHaveBeenCalled();
    expect(element.querySelector('[role="alertdialog"]')?.textContent).toContain(
      'maximum wingspan',
    );
    form.answerYes();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ wingspanMmMin: null, wingspanMmMax: 5000 }),
    );
  });

  it('asks before saving preserved wingspan for a non-winged class', () => {
    const { fixture, form, element, create } = setup();
    form.form.patchValue({ taxonomicClass: 'bird', wingspanMin: 12, wingspanMax: 20 });
    form.form.controls.taxonomicClass.setValue('mammal');
    form.submit();
    fixture.detectChanges();
    expect(create).not.toHaveBeenCalled();
    expect(form.currentReviewWarning()?.code).toBe('wingspanUnusualForClass');
    expect(element.querySelector('[role="alertdialog"]')?.textContent).toContain(
      'wingspan for a mammal',
    );
    form.answerYes();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ wingspanMmMin: 120, wingspanMmMax: 200 }),
    );
  });

  it('asks about a wingspan and length mismatch', () => {
    const { form, create } = setup();
    form.form.patchValue({ taxonomicClass: 'bird', wingspanMax: 300, lengthMax: 30 });
    form.submit();
    expect(create).not.toHaveBeenCalled();
    expect(form.currentReviewWarning()?.code).toBe('wingspanLengthMismatch');
    form.answerYes();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ wingspanMmMax: 3000, lengthMmMax: 300 }),
    );
  });

  it('rounds a fractional millimetre to storage precision', () => {
    const { form, create } = setup();
    form.form.controls.wingspanUnit.setValue('mm');
    form.changeUnit('wingspan');
    form.form.patchValue({ wingspanMin: 12.345, wingspanMax: null });
    form.submit();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ wingspanMmMin: 12.35, wingspanMmMax: null }),
    );
  });

  it('returns focus to wingspan after No without saving', () => {
    const { fixture, form, element, wingspan, create } = setup();
    form.form.patchValue({ taxonomicClass: 'bird', wingspanMax: 500 });
    form.submit();
    fixture.detectChanges();
    expect(document.activeElement).toBe(element.querySelector('[role="alertdialog"]'));
    form.answerNo();
    fixture.detectChanges();
    expect(element.querySelector('[role="alertdialog"]')).toBeNull();
    expect(document.activeElement).toBe(wingspan());
    expect(create).not.toHaveBeenCalled();
    expect(form.form.controls.wingspanMax.value).toBe(500);
  });

  it('clears wingspan, unit, visibility and prior confirmation for another animal', () => {
    const { fixture, form, wingspan, create } = setup(undefined, true);
    form.form.controls.wingspanUnit.setValue('m');
    form.changeUnit('wingspan');
    form.form.patchValue({ taxonomicClass: 'bird', wingspanMax: 5 });
    form.submit();
    form.answerYes();
    fixture.detectChanges();
    expect(create).toHaveBeenCalledOnce();
    expect(form.submittedPending()).not.toBeNull();
    form.addAnother();
    fixture.detectChanges();
    expect(form.form.getRawValue()).toEqual(
      expect.objectContaining({
        wingspanMin: null,
        wingspanMax: null,
        wingspanUnit: 'cm',
        taxonomicClass: '',
      }),
    );
    expect(wingspan()).toBeNull();
    form.form.patchValue({
      commonName: 'Another animal',
      iucnStatus: 'least concern',
      taxonomicClass: 'bird',
      habitat: 'Forest canopy',
      habitatTypes: ['forest'],
      rangeRegion: 'Worldwide',
      wingspanMax: 500,
    });
    form.submit();
    fixture.detectChanges();
    expect(form.currentReviewWarning()?.code).toBe('wingspanOutOfRange');
    expect(create).toHaveBeenCalledOnce();
    form.answerNo();
    form.form.controls.wingspanUnit.setValue('m');
    form.changeUnit('wingspan');
    expect(form.form.controls.wingspanMax.value).toBe(5);
  });
});
