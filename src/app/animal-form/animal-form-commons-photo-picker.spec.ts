import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CommonsPhotoCandidate,
  CommonsPhotoCandidatesResponse,
} from '../animal-model/commons-candidate.model';
import type { Animal, NewAnimal } from '../animal-model/animal.model';
import type { AnimalImage } from '../animal-model/animal-image.model';
import { AnimalService, type ImageCreditLookup } from '../shared/animal.service';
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
  dangerLevel: null,
  activityPattern: null,
  skittishness: null,
  handlingOk: null,
  rangeKind: null,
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

const inaturalistPhoto: CommonsPhotoCandidate = {
  ...commonsPhoto,
  fileName: 'Photo-456.jpg',
  title: '14 Mar 2025 · Serengeti National Park, Tanzania',
  url: 'https://inaturalist-open-data.s3.amazonaws.com/photos/456/large.jpg',
  thumbnailUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/456/medium.jpg',
  attribution: 'iNaturalist photographer',
  sourcePageUrl: 'https://www.inaturalist.org/observations/123',
  licenseName: 'CC BY-NC 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
  licenseId: 'cc-by-nc-4.0',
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
    iucnStatus: 'least concern',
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
          getEndemicPlaces: () => of([]),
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
  it('keeps Save and Cancel in the sticky bar and submits through Save', () => {
    const { fixture, form, create } = setup();
    const element = fixture.nativeElement as HTMLElement;
    const bar = element.querySelector<HTMLElement>('.sticky-save-bar')!;
    const save = bar.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const cancel = bar.querySelector<HTMLAnchorElement>('a')!;

    expect(save.textContent?.trim()).toBe('Save');
    expect(cancel.textContent?.trim()).toBe('Cancel');
    expect(cancel.getAttribute('href')).toBe('/animals');
    makeFormValid(form);
    fixture.detectChanges();
    save.click();
    fixture.detectChanges();

    expect(create).toHaveBeenCalledOnce();
    expect(element.querySelector('.sticky-save-bar')).toBeNull();
    expect(element.textContent).toContain('Thanks, your animal was submitted');
  });

  it('shows a live photo count from zero through the photo limit', () => {
    const { fixture, form } = setup();
    const element = fixture.nativeElement as HTMLElement;
    const count = () => element.querySelector<HTMLElement>('.sticky-save-bar__photo-count');

    expect(count()?.textContent?.trim()).toBe('Photos 0/10');
    expect(count()?.getAttribute('aria-live')).toBe('polite');

    form.imageRows.at(0).get('url')?.setValue('https://example.com/photo-0.jpg');
    fixture.detectChanges();
    expect(count()?.textContent?.trim()).toBe('Photos 1/10');

    for (let index = 1; index < 10; index++) {
      form.addImageRow();
      form.imageRows.at(index).get('url')?.setValue(`https://example.com/photo-${index}.jpg`);
    }
    fixture.detectChanges();

    expect(count()?.textContent?.trim()).toBe('Photo limit reached');
    expect(count()?.textContent).not.toContain('10/10');
  });

  it('shows the selected-photo action only while the picker is open and adds through the picker', () => {
    const { fixture, form, getCandidates } = setup();
    const element = fixture.nativeElement as HTMLElement;
    getCandidates.mockReturnValue(of(candidatesPage([commonsPhoto, anotherCommonsPhoto])));
    form.form.controls.scientificName.setValue('Aptenodytes forsteri');
    fixture.detectChanges();

    const bar = element.querySelector<HTMLElement>('.sticky-save-bar')!;
    expect(bar.querySelector('.commons-photo-picker-add')).toBeNull();
    findButton(fixture, 'Find photos on Commons')?.click();
    fixture.detectChanges();
    expect(bar.querySelector('.commons-photo-picker-add')).toBeNull();

    const picker = element.querySelector('app-commons-photo-picker')!;
    picker
      .querySelectorAll<HTMLInputElement>('.commons-photo-card input[type="checkbox"]')[0]
      .click();
    picker
      .querySelectorAll<HTMLInputElement>('.commons-photo-card input[type="checkbox"]')[1]
      .click();
    fixture.detectChanges();

    const add = bar.querySelector<HTMLButtonElement>('.commons-photo-picker-add')!;
    expect(add.textContent?.trim()).toBe('Add 2 selected photos');
    expect(picker.querySelector('.commons-photo-picker__footer .btn-primary')).toBeNull();
    expect(picker.querySelector('.commons-photo-picker__clear')).not.toBeNull();

    form.toggleCommonsPhotoPicker();
    fixture.detectChanges();
    expect(bar.querySelector('.commons-photo-picker-add')).toBeNull();
    form.toggleCommonsPhotoPicker();
    fixture.detectChanges();
    bar.querySelector<HTMLButtonElement>('.commons-photo-picker-add')!.click();
    fixture.detectChanges();

    expect(form.currentPhotoCount()).toBe(2);
    expect(form.imageRows.at(0).get('url')?.value).toBe(commonsPhoto.url);
    expect(form.imageRows.at(1).get('url')?.value).toBe(anotherCommonsPhoto.url);
  });

  it('shows the invalid-field summary and focuses the first invalid field on request', async () => {
    const { fixture, form } = setup();
    form.submit();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const summary = element.querySelector<HTMLElement>('.sticky-save-bar__validation');
    expect(summary?.textContent).toMatch(/\d+ fields need fixing/);
    const commonName = element.querySelector<HTMLInputElement>('#animal-common-name')!;
    findButton(fixture, 'Show first')?.click();
    await fixture.whenStable();

    expect(document.activeElement).toBe(commonName);
  });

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

    expect(getCandidates).toHaveBeenCalledWith('Aptenodytes forsteri', null, null, 'commons');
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

  it('adds iNaturalist picker metadata to the shared image rows without a credit lookup', () => {
    const { fixture, form, lookupImagesCredit, getCandidates } = setup();
    form.form.controls.scientificName.setValue('Aptenodytes forsteri');
    fixture.detectChanges();
    findButton(fixture, 'Find photos on Commons')?.click();
    fixture.detectChanges();
    getCandidates.mockReturnValue(of(candidatesPage([inaturalistPhoto])));

    const element = fixture.nativeElement as HTMLElement;
    const source = element.querySelector<HTMLSelectElement>('#commons-photo-source')!;
    source.value = 'inaturalist';
    source.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    element
      .querySelector<HTMLButtonElement>('.commons-photo-picker__source-controls button')
      ?.click();
    fixture.detectChanges();
    element.querySelector<HTMLInputElement>('.commons-photo-card input[type="checkbox"]')?.click();
    fixture.detectChanges();
    findButton(fixture, 'Add 1 selected photo')?.click();
    fixture.detectChanges();

    const row = form.imageRows.at(0);
    expect(getCandidates).toHaveBeenLastCalledWith(
      'Aptenodytes forsteri',
      null,
      null,
      'inaturalist',
    );
    expect(row.get('url')?.value).toBe(inaturalistPhoto.url);
    expect(row.get('attribution')?.value).toBe('iNaturalist photographer');
    expect(row.get('sourcePageUrl')?.value).toBe(inaturalistPhoto.sourcePageUrl);
    expect(row.get('licenseName')?.value).toBe('CC BY-NC 4.0');
    expect(row.get('licenseUrl')?.value).toBe(inaturalistPhoto.licenseUrl);
    expect(form.imageLookupResult(0)?.licenseId).toBe('cc-by-nc-4.0');
    expect(lookupImagesCredit).not.toHaveBeenCalled();
  });

  it('passes the editing animal id and disables an already-present candidate', () => {
    const { fixture, form, getCandidates } = setup('admin', 10, '42', [savedImage]);
    fixture.detectChanges();
    findButton(fixture, 'Find photos on Commons')?.click();
    fixture.detectChanges();

    expect(getCandidates).toHaveBeenCalledWith('Aptenodytes forsteri', null, 42, 'commons');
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

describe('AnimalForm photo lightbox', () => {
  const dialogPrototype = HTMLDialogElement.prototype;
  const showModalDescriptor = Object.getOwnPropertyDescriptor(dialogPrototype, 'showModal');
  const closeDescriptor = Object.getOwnPropertyDescriptor(dialogPrototype, 'close');

  beforeEach(() => {
    Object.defineProperty(dialogPrototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    Object.defineProperty(dialogPrototype, 'close', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.removeAttribute('open');
        this.dispatchEvent(new Event('close'));
      },
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    if (showModalDescriptor) {
      Object.defineProperty(dialogPrototype, 'showModal', showModalDescriptor);
    } else {
      Reflect.deleteProperty(dialogPrototype, 'showModal');
    }
    if (closeDescriptor) {
      Object.defineProperty(dialogPrototype, 'close', closeDescriptor);
    } else {
      Reflect.deleteProperty(dialogPrototype, 'close');
    }
  });

  async function showPicker(
    fixture: ComponentFixture<AnimalForm>,
    form: AnimalForm,
  ): Promise<void> {
    form.form.controls.scientificName.setValue('Aptenodytes forsteri');
    fixture.detectChanges();
    findButton(fixture, 'Find photos on Commons')?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function openDialog(
    fixture: ComponentFixture<AnimalForm>,
    opener: HTMLButtonElement,
  ): Promise<HTMLDialogElement> {
    opener.focus();
    opener.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('app-image-lightbox dialog')!;
  }

  function setPhotoRow(form: AnimalForm, url = commonsPhoto.thumbnailUrl!): FormGroup {
    const row = form.imageRows.at(0) as FormGroup;
    row.patchValue({ url, focusX: 34, focusY: 71 });
    return row;
  }

  it('shows the enlarge control only for a valid preview and preserves focus behavior', async () => {
    const { fixture, form } = setup('none');
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.preview-container .photo-enlarge-button')).toBeNull();

    setPhotoRow(form, 'http://example.com/not-an-image.jpg');
    fixture.detectChanges();
    expect(element.querySelector('.preview-container .photo-enlarge-button')).toBeNull();

    const row = setPhotoRow(form);
    fixture.detectChanges();
    const preview = element.querySelector<HTMLImageElement>('.preview')!;
    Object.defineProperty(preview, 'naturalWidth', { configurable: true, value: 100 });
    Object.defineProperty(preview, 'naturalHeight', { configurable: true, value: 100 });
    vi.spyOn(preview, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 100,
      bottom: 100,
      width: 100,
      height: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    preview.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 25, clientY: 70 }));
    expect(row.get('focusX')?.value).toBe(25);
    expect(row.get('focusY')?.value).toBe(70);
    expect(element.querySelector<HTMLDialogElement>('app-image-lightbox dialog')?.open).toBe(false);

    const opener = element.querySelector<HTMLButtonElement>(
      '.preview-container .photo-enlarge-button',
    )!;
    const dialog = await openDialog(fixture, opener);
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector<HTMLImageElement>('.lightbox-image')?.getAttribute('src')).toBe(
      commonsPhoto.thumbnailUrl!.replace('320px-', '1280px-'),
    );
    expect(row.get('focusX')?.value).toBe(25);
    expect(row.get('focusY')?.value).toBe(70);
    expect(dialog.querySelector('.lightbox-arrow')).toBeNull();
    dialog.querySelector<HTMLButtonElement>('.lightbox-close')!.click();
    fixture.detectChanges();
    preview.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(element.querySelector('.preview-container .photo-enlarge-button')).toBeNull();
  });

  it('opens a Commons candidate without selecting it and shows its credits', async () => {
    const { fixture, form } = setup('tester');
    form.form.controls.commonName.setValue('Test animal');
    await showPicker(fixture, form);
    const picker = (fixture.nativeElement as HTMLElement).querySelector(
      'app-commons-photo-picker',
    )!;
    const checkbox = picker.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    const opener = picker.querySelector<HTMLButtonElement>('.photo-enlarge-button')!;

    const dialog = await openDialog(fixture, opener);

    expect(dialog.open).toBe(true);
    expect(checkbox.checked).toBe(false);
    expect(picker.textContent).toContain('0 selected');
    expect(dialog.querySelector<HTMLImageElement>('.lightbox-image')?.getAttribute('src')).toBe(
      commonsPhoto.url,
    );
    expect(dialog.querySelector<HTMLImageElement>('.lightbox-image')?.alt).toBe('Test animal');
    expect(dialog.textContent).toContain('Commons photographer');
    expect(dialog.textContent).toContain('CC BY-SA 4.0');
    expect(dialog.querySelector('.lightbox-arrow')).toBeNull();
    dialog.querySelector<HTMLButtonElement>('.lightbox-close')!.click();
    fixture.detectChanges();
    picker.querySelector<HTMLImageElement>('.commons-photo-card__image-frame img')!.click();
    fixture.detectChanges();
    expect(checkbox.checked).toBe(true);
    expect(picker.textContent).toContain('1 selected');

    const selectedDialog = await openDialog(fixture, opener);
    expect(selectedDialog.open).toBe(true);
    expect(checkbox.checked).toBe(true);
    expect(picker.textContent).toContain('1 selected');
  });

  it('falls back to the Commons thumbnail URL when the original URL is missing', async () => {
    const candidate = { ...commonsPhoto, url: '', thumbnailUrl: commonsPhoto.thumbnailUrl };
    const { fixture, form, getCandidates } = setup('tester');
    getCandidates.mockReturnValue(of(candidatesPage([candidate])));
    await showPicker(fixture, form);
    const picker = (fixture.nativeElement as HTMLElement).querySelector(
      'app-commons-photo-picker',
    )!;
    const dialog = await openDialog(
      fixture,
      picker.querySelector<HTMLButtonElement>('.photo-enlarge-button')!,
    );

    expect(dialog.querySelector<HTMLImageElement>('.lightbox-image')?.getAttribute('src')).toBe(
      candidate.thumbnailUrl,
    );
  });

  it('allows opening already-added and full-limit candidates with disabled checkboxes', async () => {
    const { fixture, form, getCandidates } = setup('tester', 1, '42', [savedImage]);
    getCandidates.mockReturnValue(of(candidatesPage([commonsPhoto, anotherCommonsPhoto])));
    await showPicker(fixture, form);
    const picker = (fixture.nativeElement as HTMLElement).querySelector(
      'app-commons-photo-picker',
    )!;
    const checkboxes = picker.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    const buttons = picker.querySelectorAll<HTMLButtonElement>('.photo-enlarge-button');
    expect(checkboxes[0]?.disabled).toBe(true);
    expect(checkboxes[1]?.disabled).toBe(true);

    const alreadyAddedDialog = await openDialog(fixture, buttons[0]!);
    expect(alreadyAddedDialog.open).toBe(true);
    alreadyAddedDialog.querySelector<HTMLButtonElement>('.lightbox-close')!.click();
    fixture.detectChanges();
    const fullLimitDialog = await openDialog(fixture, buttons[1]!);

    expect(fullLimitDialog.open).toBe(true);
    expect(checkboxes[0]?.disabled).toBe(true);
    expect(checkboxes[1]?.disabled).toBe(true);
  });

  it('closes on Escape without closing the picker or changing selection', async () => {
    const { fixture, form } = setup('tester');
    await showPicker(fixture, form);
    const picker = (fixture.nativeElement as HTMLElement).querySelector(
      'app-commons-photo-picker',
    )!;
    const checkbox = picker.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    checkbox.click();
    fixture.detectChanges();
    const opener = picker.querySelector<HTMLButtonElement>('.photo-enlarge-button')!;
    const dialog = await openDialog(fixture, opener);

    dialog.dispatchEvent(new Event('cancel', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(dialog.open).toBe(false);
    expect(form.commonsPhotoPickerOpen()).toBe(true);
    expect(checkbox.checked).toBe(true);
    expect(fixture.nativeElement.ownerDocument.activeElement).toBe(opener);
  });

  it('closes from the close button and backdrop and restores focus', async () => {
    const { fixture, form } = setup('tester');
    await showPicker(fixture, form);
    const picker = (fixture.nativeElement as HTMLElement).querySelector(
      'app-commons-photo-picker',
    )!;
    const opener = picker.querySelector<HTMLButtonElement>('.photo-enlarge-button')!;
    const closeButtonDialog = await openDialog(fixture, opener);
    closeButtonDialog.querySelector<HTMLButtonElement>('.lightbox-close')!.click();
    fixture.detectChanges();
    expect(closeButtonDialog.open).toBe(false);
    expect(fixture.nativeElement.ownerDocument.activeElement).toBe(opener);

    const backdropDialog = await openDialog(fixture, opener);
    backdropDialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(backdropDialog.open).toBe(false);
    expect(fixture.nativeElement.ownerDocument.activeElement).toBe(opener);
  });

  it('closes cleanly when the enlarged image fails to load', async () => {
    const { fixture, form } = setup('tester');
    await showPicker(fixture, form);
    const picker = (fixture.nativeElement as HTMLElement).querySelector(
      'app-commons-photo-picker',
    )!;
    const dialog = await openDialog(
      fixture,
      picker.querySelector<HTMLButtonElement>('.photo-enlarge-button')!,
    );
    dialog.querySelector('.lightbox-image')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(dialog.open).toBe(false);
  });

  it('uses row credits before lookup credits and falls back for empty row fields', async () => {
    const { fixture, form } = setup('none');
    const row = setPhotoRow(form, commonsPhoto.thumbnailUrl!);
    row.patchValue({ attribution: 'Row photographer', licenseName: '' });
    const lookup: ImageCreditLookup = {
      url: commonsPhoto.url,
      attribution: 'Lookup photographer',
      sourcePageUrl: commonsPhoto.sourcePageUrl,
      licenseName: 'CC BY-SA 4.0',
      licenseUrl: commonsPhoto.licenseUrl,
      width: 2400,
      height: 1600,
    };
    form.lookupResults.set(new Map([[row, lookup]]));
    fixture.detectChanges();
    const opener = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.preview-container .photo-enlarge-button',
    )!;
    const dialog = await openDialog(fixture, opener);

    expect(dialog.textContent).toContain('Row photographer');
    expect(dialog.textContent).not.toContain('Lookup photographer');
    expect(dialog.textContent).toContain('CC BY-SA 4.0');
    expect(
      dialog.querySelector<HTMLImageElement>('.lightbox-image')?.getAttribute('src'),
    ).toContain('1280px-Penguinu.jpg');
  });
});
