import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { AnimalForm } from './animal-form';
import { provideFormOptions } from './animal-form-test-support';

function storedAnimal(
  legSpanMmMin: number | null,
  legSpanMmMax: number | null,
  taxonomicClass = 'invertebrate',
): Animal {
  return {
    id: 42,
    commonName: 'Test animal',
    taxonomicClass,
    lengthMmMin: null,
    lengthMmMax: null,
    wingspanMmMin: null,
    wingspanMmMax: null,
    legSpanMmMin,
    legSpanMmMax,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
  } as Animal;
}

async function setup(animal?: Animal) {
  const create = vi.fn(() => of({ id: 1, commonName: 'Test animal', status: 'approved' }));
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
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(AnimalForm);
  if (animal) fixture.componentRef.setInput('id', String(animal.id));
  fixture.detectChanges();
  await fixture.whenStable();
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
  const legSpan = () => element.querySelector<HTMLInputElement>('[aria-label="Leg span maximum"]');
  return { fixture, form, element, legSpan, create, update, service, navigate };
}

describe('AnimalForm leg span', () => {
  it.each([
    { animalClass: '', visible: false },
    { animalClass: 'invertebrate', visible: true },
    { animalClass: '  InVeRtEbRaTe  ', visible: true },
    { animalClass: 'mammal', visible: false },
    { animalClass: 'bird', visible: false },
  ])('offers the fact only for eligible class $animalClass', async ({ animalClass, visible }) => {
    const { fixture, form, legSpan } = await setup();
    form.form.controls.taxonomicClass.setValue(animalClass);
    fixture.detectChanges();

    expect(form.addableFacts().includes('legSpan')).toBe(visible);
    expect(legSpan()).toBeNull();
    if (visible) {
      form.addMeasurement('legSpan');
      fixture.detectChanges();
      expect(legSpan()).not.toBeNull();
    }
  });

  it('keeps an existing value visible on a non-invertebrate animal', async () => {
    const { fixture, form, legSpan } = await setup();
    form.form.patchValue({ taxonomicClass: 'invertebrate', legSpanMin: 0 });
    fixture.detectChanges();
    form.form.controls.taxonomicClass.setValue('mammal');
    fixture.detectChanges();

    expect(legSpan()).not.toBeNull();
    expect(form.form.controls.legSpanMin.value).toBe(0);
    form.form.patchValue({ legSpanMin: null, legSpanMax: null });
    fixture.detectChanges();
    expect(legSpan()).not.toBeNull();
    form.removeMeasurement('legSpan');
    fixture.detectChanges();
    expect(legSpan()).toBeNull();
  });

  it('saves entered values in canonical millimetres and empty values as null', async () => {
    const { form, create } = await setup();
    form.form.patchValue({
      taxonomicClass: 'invertebrate',
      legSpanMin: 30,
      legSpanMax: 50,
      legSpanUnit: 'cm',
    });
    form.submit();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ legSpanMmMin: 300, legSpanMmMax: 500 }),
    );

    create.mockClear();
    form.form.patchValue({ legSpanMin: null, legSpanMax: null });
    form.submit();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ legSpanMmMin: null, legSpanMmMax: null }),
    );
  });

  it('converts between mm, cm and m without losing values', async () => {
    const { fixture, form, element, create } = await setup();
    form.form.patchValue({ taxonomicClass: 'invertebrate', legSpanMin: 30, legSpanMax: 50 });
    fixture.detectChanges();
    const select = element.querySelector<HTMLSelectElement>('[aria-label="Leg span unit"]')!;

    select.value = 'm';
    select.dispatchEvent(new Event('change'));
    expect(form.form.controls.legSpanMin.value).toBe(0.3);
    expect(form.form.controls.legSpanMax.value).toBe(0.5);
    select.value = 'mm';
    select.dispatchEvent(new Event('change'));
    expect(form.form.controls.legSpanMin.value).toBe(300);
    expect(form.form.controls.legSpanMax.value).toBe(500);
    form.submit();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ legSpanMmMin: 300, legSpanMmMax: 500 }),
    );
  });

  it('loads stored millimetres in the chosen unit and preserves a one-sided range', async () => {
    const { form, update, service } = await setup(storedAnimal(null, 300, 'mammal'));

    expect(service.getById).toHaveBeenCalledWith(42);
    expect(form.form.getRawValue()).toEqual(
      expect.objectContaining({ legSpanUnit: 'cm', legSpanMin: null, legSpanMax: 30 }),
    );
    form.submit();
    expect(update).toHaveBeenCalledWith(
      42,
      expect.objectContaining({ legSpanMmMin: null, legSpanMmMax: 300 }),
    );
  });

  it('flags a reversed range and clears leg span when adding another animal', async () => {
    const { fixture, form, element, create } = await setup();
    form.form.patchValue({ taxonomicClass: 'invertebrate', legSpanMin: 50, legSpanMax: 30 });
    form.submit();
    fixture.detectChanges();

    expect(create).not.toHaveBeenCalled();
    expect(form.rangeReversed('legSpanMin')).toBe(true);
    expect(element.textContent).toContain(
      'Enter a valid range; the minimum must not exceed the maximum.',
    );

    form.form.controls.legSpanUnit.setValue('m');
    form.changeUnit('legSpan');
    form.addAnother();
    expect(form.form.getRawValue()).toEqual(
      expect.objectContaining({ legSpanMin: null, legSpanMax: null, legSpanUnit: 'cm' }),
    );
    expect(form.showLegSpan()).toBe(false);
  });

  it('loads and saves an existing span on an animal from another class', async () => {
    const { fixture, form, legSpan, update } = await setup(storedAnimal(300, 500, 'mammal'));
    fixture.detectChanges();

    expect(legSpan()).not.toBeNull();
    expect(form.form.controls.legSpanMin.value).toBe(30);
    expect(form.form.controls.legSpanMax.value).toBe(50);
    form.submit();
    expect(update).toHaveBeenCalledWith(
      42,
      expect.objectContaining({ legSpanMmMin: 300, legSpanMmMax: 500 }),
    );
  });
});
