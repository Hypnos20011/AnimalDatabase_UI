import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  CommonsPhotoCandidate,
  CommonsPhotoCandidatesResponse,
} from '../animal-model/commons-candidate.model';
import type { Animal, NewAnimal } from '../animal-model/animal.model';
import type { AnimalImage } from '../animal-model/animal-image.model';
import { AnimalService } from '../shared/animal.service';
import { CommonsPhotosService } from '../shared/commons-photos.service';
import { FormOptionsService } from '../shared/form-options.service';
import { AnimalForm } from './animal-form';
import { FORM_OPTIONS_FIXTURE, provideAdminRole } from './animal-form-test-support';

const animal: Animal = {
  id: 42,
  commonName: 'Test animal',
  scientificName: 'Aptenodytes forsteri',
  family: null,
  taxonomicClass: 'bird',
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
  habitat: 'Antarctic coast',
  habitatTypes: ['ocean'],
  rangeRegion: 'Antarctica',
  profile: null,
  sourceUrl: null,
  thumbnailUrl: null,
  thumbnail: null,
  status: 'pending',
  submittedBy: 'tester',
  reviewedAt: null,
  reviewNote: null,
  createdAt: '',
  updatedAt: '',
};

const commonsPhoto: CommonsPhotoCandidate = {
  fileName: 'Penguinu.jpg',
  title: 'File:Penguinu.jpg',
  url: 'https://upload.wikimedia.org/wikipedia/commons/a/a1/Penguinu.jpg',
  thumbnailUrl:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Penguinu.jpg/320px-Penguinu.jpg',
  width: 1200,
  height: 800,
  attribution: 'Commons photographer',
  sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Penguinu.jpg',
  licenseName: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  licenseId: 'cc-by-sa-4.0',
  usedOnAnimal: null,
};

const anotherCommonsPhoto: CommonsPhotoCandidate = {
  ...commonsPhoto,
  fileName: 'Emperor_penguin.jpg',
  title: 'File:Emperor penguin.jpg',
  url: 'https://upload.wikimedia.org/wikipedia/commons/b/b2/Emperor_penguin.jpg',
  sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Emperor_penguin.jpg',
};

function candidatesPage(
  candidates: CommonsPhotoCandidate[] = [commonsPhoto],
): CommonsPhotoCandidatesResponse {
  return {
    category: 'Emperor penguins',
    categoryUrl: 'https://commons.wikimedia.org/wiki/Category:Emperor_penguins',
    categoryFound: true,
    categorySource: 'wikidata',
    subcategoryCount: 0,
    totalFiles: candidates.length,
    candidates,
    nextCursor: null,
    hidden: { licence: 0, notPhoto: 0 },
  };
}

const savedImage: AnimalImage = {
  id: 1,
  animalId: animal.id,
  kind: 'unspecified',
  url: 'https://upload.wikimedia.org/wikipedia/commons/a/a1/Penguinu.jpg',
  caption: null,
  attribution: 'Saved photographer',
  sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Penguinu.jpg',
  licenseName: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  openverseId: null,
  focusX: 50,
  focusY: 50,
  media: null,
  sortOrder: 0,
  createdAt: '',
};

function makeFormValid(form: AnimalForm): void {
  form.form.patchValue({
    commonName: 'Test animal',
    scientificName: 'Aptenodytes forsteri',
    habitat: 'Antarctic coast',
    habitatTypes: ['ocean'],
    rangeRegion: 'Antarctica',
  });
}

function setup(
  role: 'none' | 'tester' | 'admin' = 'tester',
  maxImages = 10,
  id?: string,
  images: AnimalImage[] = [],
) {
  const create = vi.fn((_animal: NewAnimal) => of(animal));
  const update = vi.fn((_id: number, _animal: NewAnimal) => of(animal));
  const lookupImagesCredit = vi.fn(() =>
    of({
      url: commonsPhoto.url,
      attribution: commonsPhoto.attribution,
      sourcePageUrl: commonsPhoto.sourcePageUrl,
      licenseName: commonsPhoto.licenseName,
      licenseUrl: commonsPhoto.licenseUrl,
      licenseId: commonsPhoto.licenseId,
      width: 414,
      height: 295,
      usedOnAnimal: { id: 99, commonName: 'Another penguin' },
    }),
  );
  const getCandidates = vi.fn(() => of(candidatesPage()));
  const animalService = {
    getAll: vi.fn(() => of([])),
    getById: vi.fn(() => of(animal)),
    getImages: vi.fn(() => of(images)),
    getTranslation: vi.fn(() => of(null)),
    create,
    update,
    lookupImagesCredit,
  };
  TestBed.configureTestingModule({
    imports: [AnimalForm],
    providers: [
      {
        provide: FormOptionsService,
        useValue: {
          isConfigured: true,
          get: () => of({ ...FORM_OPTIONS_FIXTURE, maxImages }),
        },
      },
      provideAdminRole(role),
      provideRouter([]),
      { provide: AnimalService, useValue: animalService },
      { provide: CommonsPhotosService, useValue: { getCandidates } },
    ],
  });
  const fixture: ComponentFixture<AnimalForm> = TestBed.createComponent(AnimalForm);
  if (id) fixture.componentRef.setInput('id', id);
  fixture.detectChanges();
  return {
    fixture,
    form: fixture.componentInstance,
    create,
    update,
    lookupImagesCredit,
    getCandidates,
  };
}

function findButton(fixture: ComponentFixture<AnimalForm>, text: string): HTMLButtonElement | null {
  return (
    (Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((button) =>
      button.textContent?.trim().includes(text),
    ) as HTMLButtonElement | undefined) ?? null
  );
}

afterEach(() => TestBed.resetTestingModule());

describe('AnimalForm Commons photo picker', () => {
  it.each(['tester', 'admin'] as const)('shows the picker for %s role', (role) => {
    const { fixture } = setup(role);

    expect(findButton(fixture, 'Find photos on Commons')).not.toBeNull();
  });

  it('hides the picker from other roles', () => {
    const { fixture } = setup('none');

    expect(findButton(fixture, 'Find photos on Commons')).toBeNull();
  });

  it('requires three scientific-name characters before opening the picker', () => {
    const tester = setup('tester');
    const pickerButton = findButton(tester.fixture, 'Find photos on Commons');
    expect(pickerButton?.disabled).toBe(true);
    expect(tester.fixture.nativeElement.textContent).toContain('Enter the scientific name first.');

    tester.form.form.controls.scientificName.setValue('Ap');
    tester.fixture.detectChanges();
    expect(pickerButton?.disabled).toBe(true);
    tester.form.form.controls.scientificName.setValue('Apt');
    tester.fixture.detectChanges();
    expect(pickerButton?.disabled).toBe(false);
  });

  it('closes on Escape and returns keyboard focus to the toggle', async () => {
    const { fixture, form } = setup();
    form.form.controls.scientificName.setValue('Aptenodytes forsteri');
    fixture.detectChanges();
    const toggle = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.commons-photo-picker-toggle',
    )!;
    toggle.focus();
    toggle.click();
    fixture.detectChanges();

    const section = (fixture.nativeElement as HTMLElement).querySelector(
      'app-commons-photo-picker section',
    )!;
    section.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
    await fixture.whenStable();

    expect(form.commonsPhotoPickerOpen()).toBe(false);
    expect(document.activeElement).toBe(toggle);
  });

  it('fills the blank placeholder and seeds metadata without an extra lookup', () => {
    const { fixture, form, lookupImagesCredit, getCandidates } = setup();
    form.form.controls.scientificName.setValue('Aptenodytes forsteri');
    fixture.detectChanges();
    findButton(fixture, 'Find photos on Commons')?.click();
    fixture.detectChanges();

    expect(getCandidates).toHaveBeenCalledWith('Aptenodytes forsteri', null, null);
    const checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '.commons-photo-card input[type="checkbox"]',
    );
    checkbox?.click();
    fixture.detectChanges();
    findButton(fixture, 'Add 1 selected photo')?.click();
    fixture.detectChanges();

    const row = form.imageRows.at(0);
    expect(form.imageRows.length).toBe(1);
    expect(row.get('url')?.value).toBe(commonsPhoto.url);
    expect(row.get('attribution')?.value).toBe(commonsPhoto.attribution);
    expect(row.get('sourcePageUrl')?.value).toBe(commonsPhoto.sourcePageUrl);
    expect(row.get('licenseName')?.value).toBe(commonsPhoto.licenseName);
    expect(form.imageLookupResult(0)).toEqual(
      expect.objectContaining({
        url: commonsPhoto.url,
        attribution: commonsPhoto.attribution,
        sourcePageUrl: commonsPhoto.sourcePageUrl,
        licenseName: commonsPhoto.licenseName,
        licenseId: commonsPhoto.licenseId,
        width: commonsPhoto.width,
      }),
    );
    expect(form.hasFocusPoint(row)).toBe(false);
    expect(form.commonsPhotoPickerStatus()).toBe(
      'Added 1 photo. Tap each photo to set its focus point.',
    );
    expect(form.commonsPhotoPickerOpen()).toBe(true);
    expect(lookupImagesCredit).not.toHaveBeenCalled();
  });

  it('passes the editing animal id and disables an already-present candidate', () => {
    const { fixture, form, getCandidates } = setup('admin', 10, '42', [savedImage]);
    fixture.detectChanges();
    findButton(fixture, 'Find photos on Commons')?.click();
    fixture.detectChanges();

    expect(getCandidates).toHaveBeenCalledWith('Aptenodytes forsteri', null, 42);
    const checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '.commons-photo-card input[type="checkbox"]',
    );
    expect(checkbox?.checked).toBe(false);
    expect(checkbox?.disabled).toBe(true);
    expect(form.currentPhotoCount()).toBe(1);
  });

  it('disables a candidate already present in a pasted photo row', () => {
    const { fixture, form } = setup();
    form.imageRows.at(0).get('url')?.setValue(commonsPhoto.url);
    form.form.controls.scientificName.setValue('Aptenodytes forsteri');
    fixture.detectChanges();
    findButton(fixture, 'Find photos on Commons')?.click();
    fixture.detectChanges();
    const checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '.commons-photo-card input[type="checkbox"]',
    );

    expect(checkbox?.checked).toBe(false);
    expect(checkbox?.disabled).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Already added');
  });

  it('lets a removed saved photo be selected again', () => {
    const { fixture, form, getCandidates } = setup('admin', 10, '42', [savedImage]);
    fixture.detectChanges();
    findButton(fixture, 'Find photos on Commons')?.click();
    fixture.detectChanges();
    let checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '.commons-photo-card input[type="checkbox"]',
    );
    expect(checkbox?.disabled).toBe(true);

    form.removeImageRow(0);
    fixture.detectChanges();
    checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '.commons-photo-card input[type="checkbox"]',
    );

    expect(form.imageRows.length).toBe(1);
    expect(form.currentPhotoCount()).toBe(0);
    expect(checkbox?.disabled).toBe(false);
    expect(getCandidates).toHaveBeenCalledOnce();
  });

  it('shows original width and another-animal hints for pasted photo rows', () => {
    const { fixture, form, lookupImagesCredit } = setup();
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input[formControlName="url"]',
    )!;
    input.value = 'https://openverse.org/image/7f6d2fb2-1234-4a56-9876-123456789abc';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(lookupImagesCredit).toHaveBeenCalledOnce();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Only 414 px wide');
    expect(
      (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ').trim(),
    ).toContain(
      'This photo is also used on Another penguin. Check that it shows the right animal.',
    );
    expect(
      (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
        'a[href="/animals/99"]',
      )?.target,
    ).toBe('_blank');
  });

  it('adds only up to the cap and fills existing blank rows before appending', () => {
    const { form } = setup('tester', 2);
    form.addImageRow();
    form.addCommonsPhotos([
      commonsPhoto,
      anotherCommonsPhoto,
      { ...anotherCommonsPhoto, fileName: 'Extra.jpg' },
    ]);

    expect(form.imageRows.length).toBe(2);
    expect(form.currentPhotoCount()).toBe(2);
    expect(form.imageRows.at(0).get('url')?.value).toBe(commonsPhoto.url);
    expect(form.imageRows.at(1).get('url')?.value).toBe(anotherCommonsPhoto.url);
  });

  it('shows the seeded licence dropdown for a new photo on the edit form', () => {
    const { fixture, form, getCandidates, lookupImagesCredit } = setup('admin', 10, '42', [
      savedImage,
    ]);
    getCandidates.mockReturnValue(of(candidatesPage([anotherCommonsPhoto])));
    fixture.detectChanges();
    findButton(fixture, 'Find photos on Commons')?.click();
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLInputElement>('.commons-photo-card input[type="checkbox"]')
      ?.click();
    fixture.detectChanges();
    findButton(fixture, 'Add 1 selected photo')?.click();
    fixture.detectChanges();

    const licenseSelects = (
      fixture.nativeElement as HTMLElement
    ).querySelectorAll<HTMLSelectElement>('.image-row select[formControlName="licenseName"]');
    expect(form.imageRows.length).toBe(2);
    expect(licenseSelects).toHaveLength(2);
    expect(licenseSelects[1]?.value).toBe(anotherCommonsPhoto.licenseName);
    expect(lookupImagesCredit).not.toHaveBeenCalled();
  });

  it('sends new picker rows with null licence fields after focus is set', () => {
    const { fixture, form, create } = setup();
    form.form.controls.scientificName.setValue('Aptenodytes forsteri');
    fixture.detectChanges();
    findButton(fixture, 'Find photos on Commons')?.click();
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLInputElement>('.commons-photo-card input[type="checkbox"]')
      ?.click();
    fixture.detectChanges();
    findButton(fixture, 'Add 1 selected photo')?.click();
    fixture.detectChanges();
    makeFormValid(form);
    form.imageRows.at(0).patchValue({ focusX: 50, focusY: 50 });

    form.submit();
    for (let attempt = 0; form.review() && attempt < 10; attempt++) form.answerYes();

    const submitted = create.mock.calls[0]?.[0];
    expect(submitted?.images[0]).toMatchObject({
      url: commonsPhoto.url,
      attribution: commonsPhoto.attribution,
      sourcePageUrl: commonsPhoto.sourcePageUrl,
      licenseName: null,
      licenseUrl: null,
      focusX: 50,
      focusY: 50,
    });
  });

  it('shows duplicate pasted URLs inline and blocks submit before save', () => {
    const { fixture, form, create } = setup();
    makeFormValid(form);
    const first = form.imageRows.at(0);
    first.patchValue({
      url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Penguinu.jpg/320px-Penguinu.jpg',
      focusX: 50,
      focusY: 50,
    });
    form.addImageRow();
    form.imageRows.at(1).patchValue({ url: commonsPhoto.url, focusX: 50, focusY: 50 });
    fixture.detectChanges();

    expect(form.photoDuplicate(1)).toBe(true);
    expect(form.photoDuplicateMessage(1)).toBe('This photo is already added. Remove one of them.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'This photo is already added. Remove one of them.',
    );
    const duplicateInput = (
      fixture.nativeElement as HTMLElement
    ).querySelectorAll<HTMLInputElement>('input[formControlName="url"]')[1];
    expect(duplicateInput?.getAttribute('aria-invalid')).toBe('true');

    form.submit();

    expect(create).not.toHaveBeenCalled();
    expect(form.review()).toBeNull();

    form.removeImageRow(0);
    expect(form.photoDuplicate(0)).toBe(false);
  });

  it('does not alter the existing Openverse id when building current photo keys', () => {
    const id = '7f6d2fb2-1234-4a56-9876-123456789abc';
    const openverseImage: AnimalImage = {
      ...savedImage,
      url: 'https://images.openverse.org/example.jpg',
      openverseId: id,
    };
    const { form } = setup('tester', 10, '42', [openverseImage]);

    expect(form.currentPhotoKeys().has(`openverse:${id}`)).toBe(true);
    expect(form.currentPhotoKeys().has(`url:${openverseImage.url}`)).toBe(false);
  });
});
