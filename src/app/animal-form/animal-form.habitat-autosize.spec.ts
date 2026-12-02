import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { MissingTranslationCountService } from '../shared/missing-translation-count.service';
import { AnimalForm } from './animal-form';

describe('AnimalForm Habitat textarea', () => {
  const loadedAnimal = {
    id: 1,
    commonName: 'Okapi',
    isDomesticated: false,
    habitat: 'Forest canopy',
  } as Animal;

  function setup(id?: string) {
    const animalService = {
      getAll: vi.fn(() => of([])),
      getById: vi.fn(() => of(loadedAnimal)),
      getImages: vi.fn(() => of([])),
      create: vi.fn(() => of({ id: 2, status: 'approved' } as Animal)),
      update: vi.fn(() => of(loadedAnimal)),
    };

    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        provideRouter([]),
        { provide: AnimalService, useValue: animalService },
        { provide: MissingTranslationCountService, useValue: { refresh: vi.fn() } },
      ],
    });

    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AnimalForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    fixture.componentInstance.form.controls.commonName.setValue('Okapi');

    return {
      fixture,
      form: fixture.componentInstance,
      animalService,
      element: fixture.nativeElement as HTMLElement,
    };
  }

  it('renders a bound one-row textarea and fills it when an animal loads', () => {
    const { fixture, form, element } = setup('1');
    const textarea = element.querySelector<HTMLTextAreaElement>(
      'textarea[formControlName="habitat"]',
    )!;

    expect(textarea.tagName).toBe('TEXTAREA');
    expect(textarea.classList.contains('autogrow')).toBe(true);
    expect(textarea.getAttribute('rows')).toBe('1');
    expect(textarea.hasAttribute('maxlength')).toBe(false);
    expect(textarea.value).toBe('Forest canopy');

    textarea.value = 'Woodland habitat';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    expect(form.form.controls.habitat.value).toBe('Woodland habitat');
  });

  it('prevents Enter without changing Habitat or submitting the form', () => {
    const { element, form, animalService } = setup();
    const textarea = element.querySelector<HTMLTextAreaElement>(
      'textarea[formControlName="habitat"]',
    )!;
    form.form.controls.habitat.setValue('Forest canopy');
    textarea.value = 'Forest canopy';
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    });

    textarea.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(form.form.controls.habitat.value).toBe('Forest canopy');
    expect(animalService.create).not.toHaveBeenCalled();
  });

  it('leaves Enter alone during IME composition', () => {
    const { element, form, animalService } = setup();
    const textarea = element.querySelector<HTMLTextAreaElement>(
      'textarea[formControlName="habitat"]',
    )!;
    form.form.controls.habitat.setValue('森林');
    textarea.value = '森林';
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
      isComposing: true,
    });

    textarea.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(form.form.controls.habitat.value).toBe('森林');
    expect(animalService.create).not.toHaveBeenCalled();
  });

  it('saves pasted multi-line Habitat as one line with single spaces', () => {
    const { form, animalService } = setup();
    form.form.controls.habitat.setValue('  Forest\n\tcanopy\r\n\n habitat  ');

    form.submit();

    expect(animalService.create).toHaveBeenCalledWith(
      expect.objectContaining({ habitat: 'Forest canopy habitat' }),
    );
  });

  it.each([
    ['normal habitat text', 'Forest canopy', 'Forest canopy'],
    ['empty habitat text', '', null],
  ])('preserves %s when saving', (_label, value, expected) => {
    const { form, animalService } = setup();
    form.form.controls.habitat.setValue(value);

    form.submit();

    expect(animalService.create).toHaveBeenCalledWith(
      expect.objectContaining({ habitat: expected }),
    );
  });

  it('keeps the existing 255-character validation and blocks saving longer text', () => {
    const { form, animalService, element } = setup();
    form.form.controls.habitat.setValue('a'.repeat(256));

    form.submit();

    expect(form.form.controls.habitat.hasError('maxlength')).toBe(true);
    expect(form.form.controls.habitat.touched).toBe(true);
    expect(animalService.create).not.toHaveBeenCalled();
    expect(element.querySelector('textarea[formControlName="habitat"]')).not.toBeNull();
  });
});
