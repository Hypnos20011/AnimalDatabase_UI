import { DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  afterNextRender,
  inject,
  Injector,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdminKeyService } from '../admin/admin-key.service';
import { AnimalService } from '../shared/animal.service';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { Animal, NewAnimal, NewAnimalImage } from '../animal-model/animal.model';
import { WikipediaImport } from '../animal-model/wikipedia-import.model';
import { HttpErrorResponse } from '@angular/common/http';
import { isRateLimited, retryAfterSeconds } from '../shared/rate-limit';
import { displayLabel } from '../shared/display-labels';
import { pluralWord } from '../shared/plural';
import { apiErrorMessage } from '../shared/api-error';
import { HABITAT_TYPES, MAX_HABITAT_TYPES } from '../shared/habitat-types';
import { imageDragAutoScrollDelta } from './image-drag-auto-scroll';
import {
  checkAnimalPlausibility,
  type PlausibilityField,
  type PlausibilityInput,
  type PlausibilityWarning,
  LEGSPAN_CLASSES,
  WINGSPAN_CLASSES,
} from './animal-plausibility';
import {
  chooseDisplayUnit,
  convertUnit,
  fromCanonical,
  maxInUnit,
  MeasurementKind,
  MeasurementUnit,
  toCanonical,
} from '../shared/unit-conversion';

const MEASUREMENTS: Record<MeasurementKind, { min: string; max: string; unit: string }> = {
  length: { min: 'lengthMin', max: 'lengthMax', unit: 'lengthUnit' },
  wingspan: { min: 'wingspanMin', max: 'wingspanMax', unit: 'wingspanUnit' },
  legSpan: { min: 'legSpanMin', max: 'legSpanMax', unit: 'legSpanUnit' },
  height: { min: 'heightMin', max: 'heightMax', unit: 'heightUnit' },
  weight: { min: 'weightMin', max: 'weightMax', unit: 'weightUnit' },
  lifespan: { min: 'lifespanMin', max: 'lifespanMax', unit: 'lifespanUnit' },
};

const rangeRules = (kind: MeasurementKind): ValidatorFn[] => [
  Validators.min(0),
  (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (value === null || value === undefined || value === '') return null;
    const unit = control.parent?.get(MEASUREMENTS[kind].unit)?.value as MeasurementUnit | undefined;
    if (unit === undefined) return null;
    const actual = Number(value);
    if (actual > 0 && toCanonical(actual, kind, unit) === 0) return { tooSmallToStore: true };
    const max = maxInUnit(kind, unit);
    return actual > max ? { max: { max, actual } } : null;
  },
];

const positiveInteger: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? null : { positiveInteger: true };
};

const RANGES = Object.values(MEASUREMENTS).map(({ min, max }) => [min, max] as const);

const roundInputValue = (value: number | null, unit: MeasurementUnit): number | null => {
  if (value === null) return null;
  const decimals = unit === 'month' || unit === 'year' ? 1 : 2;
  const formatted = new Intl.NumberFormat('en', { maximumFractionDigits: decimals }).format(value);
  const rounded = Number(formatted.replaceAll(',', ''));
  return value !== 0 && rounded === 0 ? Number(value.toPrecision(2)) : rounded;
};

const minNotAboveMax: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const reversed = RANGES.filter(([min, max]) => {
    const low = group.get(min)?.value;
    const high = group.get(max)?.value;
    return low !== null && low !== '' && high !== null && high !== '' && Number(low) > Number(high);
  }).map(([min]) => min as string);
  return reversed.length > 0 ? { minAboveMax: reversed } : null;
};

const IMAGE_CREDIT_FIELDS = ['attribution', 'sourcePageUrl', 'licenseName', 'licenseUrl'] as const;
type ImageCreditField = (typeof IMAGE_CREDIT_FIELDS)[number];
type ImageCreditValues = Partial<Record<ImageCreditField, string>>;

interface ImageCreditLookupState {
  resolvedUrl: string;
  values: ImageCreditValues;
}

function isImageCreditLookupUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;

    const host = url.hostname.toLowerCase();
    if (host === 'commons.wikimedia.org' || host === 'www.commons.wikimedia.org') {
      return (
        /^\/wiki\/file(?::|%3a)/i.test(url.pathname) ||
        (url.pathname.toLowerCase() === '/w/index.php' &&
          /^file:/i.test(url.searchParams.get('title') ?? ''))
      );
    }

    if (host === 'openverse.org' || host === 'www.openverse.org') {
      return (
        /^\/(?:[^/]+\/)?image\/[^/]+\/?$/i.test(url.pathname) ||
        !!url.searchParams.get('id')?.trim()
      );
    }
  } catch {}

  return false;
}

@Component({
  selector: 'app-animal-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './animal-form.html',
  styleUrl: './animal-form.css',
})
export class AnimalForm {
  protected readonly displayLabel = displayLabel;
  id = input<string>();
  draggedImageIndex = signal<number | null>(null);
  dropTargetImageIndex = signal<number | null>(null);

  private readonly document = inject(DOCUMENT);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private animalService = inject(AnimalService);
  private animalCatalog = inject(AnimalCatalogService);
  private router = inject(Router);
  private imageDragFrame: number | null = null;
  private imageDragClientY: number | null = null;
  private imageDragListenersActive = false;

  private readonly onImageDragOverDocument = (event: Event): void => {
    if (this.draggedImageIndex() === null) return;
    const dragEvent = event as DragEvent;
    dragEvent.preventDefault();
    this.imageDragClientY = dragEvent.clientY;
    this.scheduleImageDragAutoScroll();
  };

  private readonly onImageDragLeaveDocument = (event: Event): void => {
    const dragEvent = event as DragEvent;
    const viewportHeight = this.document.defaultView?.innerHeight ?? 0;
    const target = dragEvent.target;
    const documentBoundary =
      target === this.document ||
      target === this.document.documentElement ||
      target === this.document.body;
    const leftDocument = documentBoundary && (dragEvent as MouseEvent).relatedTarget === null;
    if (leftDocument || dragEvent.clientY < 0 || dragEvent.clientY >= viewportHeight) {
      this.stopImageDragAutoScroll();
    }
  };

  readonly classes = ['mammal', 'bird', 'reptile', 'amphibian', 'fish', 'invertebrate'];
  readonly statuses = [
    'least concern',
    'near threatened',
    'vulnerable',
    'endangered',
    'critically endangered',
    'extinct in the wild',
    'extinct',
    'data deficient',
    'not evaluated',
  ];

  readonly habitatTypes = HABITAT_TYPES;
  readonly maxHabitatTypes = MAX_HABITAT_TYPES;

  editing = computed(() => !!this.id());
  loadingAnimal = signal(false);
  protected readonly iucnStatusSourceHint = signal<string | null>(null);
  saving = signal(false);
  submittedPending = signal<Animal | null>(null);
  wikiUrl = signal('');
  importing = signal(false);
  importMessage = signal('');
  importError = signal('');
  importWarnings = signal<string[]>([]);
  error = signal('');
  importedFromWikipedia = signal(false);
  review = signal<{ queue: PlausibilityWarning[]; index: number } | null>(null);
  private confirmedKeys = signal<ReadonlySet<string>>(new Set());
  private baselineKeys = signal<ReadonlySet<string>>(new Set());

  private originalCaptions = new Map<string, string | null>();
  private importedImageUrl = '';
  private savedImageUrl = '';
  private savedScientificName = '';
  private importedValues = new Map<string, unknown>();
  private importedImageCredits = new Map<FormGroup, ImageCreditValues>();
  private imageCreditLookups = new Map<FormGroup, ImageCreditLookupState>();
  private pendingImageCreditLookups = new Map<FormGroup, string>();
  private imageCreditLookupMessages = signal<ReadonlyMap<FormGroup, string>>(new Map());
  private cancelImports = new Subject<void>();
  private activeUnits: Record<MeasurementKind, MeasurementUnit> = {
    length: 'cm',
    wingspan: 'cm',
    legSpan: 'cm',
    height: 'cm',
    weight: 'kg',
    lifespan: 'year',
  };

  form = this.fb.group(
    {
      commonName: ['', [Validators.required, Validators.maxLength(120)]],
      scientificName: ['', Validators.maxLength(150)],
      family: ['', Validators.maxLength(120)],
      taxonomicClass: [''],
      isDomesticated: [false],
      lengthMin: [null as number | null, rangeRules('length')],
      lengthMax: [null as number | null, rangeRules('length')],
      lengthUnit: ['cm' as MeasurementUnit],
      wingspanMin: [null as number | null, rangeRules('wingspan')],
      wingspanMax: [null as number | null, rangeRules('wingspan')],
      wingspanUnit: ['cm' as MeasurementUnit],
      legSpanMin: [null as number | null, rangeRules('legSpan')],
      legSpanMax: [null as number | null, rangeRules('legSpan')],
      legSpanUnit: ['cm' as MeasurementUnit],
      heightMin: [null as number | null, rangeRules('height')],
      heightMax: [null as number | null, rangeRules('height')],
      heightUnit: ['cm' as MeasurementUnit],
      weightMin: [null as number | null, rangeRules('weight')],
      weightMax: [null as number | null, rangeRules('weight')],
      weightUnit: ['kg' as MeasurementUnit],
      lifespanMin: [null as number | null, rangeRules('lifespan')],
      lifespanMax: [null as number | null, rangeRules('lifespan')],
      lifespanUnit: ['year' as MeasurementUnit],
      iucnStatus: [''],
      iucnTaxonId: [null as number | null, positiveInteger],
      habitat: ['', Validators.maxLength(255)],
      habitatTypes: this.fb.nonNullable.control<string[]>(
        [],
        Validators.maxLength(MAX_HABITAT_TYPES),
      ),
      rangeRegion: ['', Validators.maxLength(255)],
      profile: ['', Validators.maxLength(20000)],
      sourceUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https:\/\/\S+$/)]],
      images: this.fb.array([this.createImageRow()]),
    },
    { validators: minNotAboveMax },
  );
  private readonly initialFormValue = this.form.getRawValue();
  private imageRowsValue = toSignal(this.imageRows.valueChanges, {
    initialValue: this.imageRows.value,
  });
  private formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  habitatTypesFull = computed(() => {
    this.formValue();
    return this.form.controls.habitatTypes.value.length >= MAX_HABITAT_TYPES;
  });
  showWingspan = computed(() => {
    this.formValue();
    const value = this.form.getRawValue();
    const taxonomicClass = (value.taxonomicClass ?? '').trim().toLowerCase();
    return (
      WINGSPAN_CLASSES.includes(taxonomicClass as (typeof WINGSPAN_CLASSES)[number]) ||
      value.wingspanMin != null ||
      value.wingspanMax != null
    );
  });
  showLegSpan = computed(() => {
    this.formValue();
    const value = this.form.getRawValue();
    const taxonomicClass = (value.taxonomicClass ?? '').trim().toLowerCase();
    return (
      LEGSPAN_CLASSES.includes(taxonomicClass as (typeof LEGSPAN_CLASSES)[number]) ||
      value.legSpanMin != null ||
      value.legSpanMax != null
    );
  });

  private existingAnimals = signal<Animal[]>([]);
  private commonNameValue = toSignal(this.form.controls.commonName.valueChanges, {
    initialValue: '',
  });
  private scientificNameValue = toSignal(this.form.controls.scientificName.valueChanges, {
    initialValue: '',
  });

  plausibility = computed(() => {
    this.formValue();
    return checkAnimalPlausibility(this.plausibilityInput());
  });

  currentReviewWarning(): PlausibilityWarning | null {
    const review = this.review();
    return review ? (review.queue[review.index] ?? null) : null;
  }

  plausibilityHint(
    code: 'lifespanInMonthsHint' | 'classMissing' | 'missingAfterImport',
  ): PlausibilityWarning | undefined {
    return this.plausibility().find((warning) => warning.code === code);
  }

  blockNewline(event: Event): void {
    const keyboardEvent = event as KeyboardEvent;
    if (keyboardEvent.key === 'Enter' && !keyboardEvent.isComposing) keyboardEvent.preventDefault();
  }

  isHabitatTypeSelected(type: string): boolean {
    return this.form.controls.habitatTypes.value.includes(type);
  }

  toggleHabitatType(type: string): void {
    const selected = this.form.controls.habitatTypes.value;
    if (selected.includes(type)) {
      this.form.controls.habitatTypes.setValue(selected.filter((item) => item !== type));
    } else if (selected.length < MAX_HABITAT_TYPES) {
      this.form.controls.habitatTypes.setValue([...selected, type]);
    }
  }

  duplicates = computed(() => {
    const common = this.normalize(this.commonNameValue());
    const scientific = this.normalize(this.scientificNameValue());
    if (!common && !scientific) return [];
    const currentId = Number(this.id());
    return this.existingAnimals().filter(
      (a) =>
        a.id !== currentId &&
        ((!!common && this.normalize(a.commonName) === common) ||
          (!!scientific && this.normalize(a.scientificName) === scientific)),
    );
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.stopImageDragAutoScroll());
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.review()) this.review.set(null);
    });
    this.animalService.getAll().subscribe({
      next: (animals) => this.existingAnimals.set(animals),
    });
    effect(() => {
      const id = this.id();
      untracked(() => {
        if (id) this.loadAnimal(Number(id));
      });
    });
    this.form.controls.isDomesticated.valueChanges.subscribe((isDomesticated) => {
      if (isDomesticated) {
        this.form.controls.iucnStatus.setValue('');
        this.form.controls.iucnStatus.disable();
      } else {
        this.form.controls.iucnStatus.enable();
      }
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const pending = this.plausibility().filter(
      (warning) =>
        warning.severity === 'warn' &&
        !this.baselineKeys().has(warning.key) &&
        !this.confirmedKeys().has(warning.key),
    );
    if (pending.length > 0) {
      this.review.set({ queue: pending, index: 0 });
      this.focusReviewPanel();
      return;
    }

    this.save();
  }

  answerYes(): void {
    const review = this.review();
    const warning = this.currentReviewWarning();
    if (!review || !warning) return;

    this.confirmedKeys.update((keys) => new Set(keys).add(warning.key));
    if (review.index + 1 < review.queue.length) {
      this.review.set({ ...review, index: review.index + 1 });
      this.focusReviewPanel();
      return;
    }

    this.review.set(null);
    this.save();
  }

  answerNo(): void {
    const field = this.currentReviewWarning()?.field;
    this.review.set(null);
    const controlName = field ? this.controlForPlausibilityField(field) : null;
    if (controlName) this.focusControlAfterRender(controlName);
  }

  private save(): void {
    const v = this.form.getRawValue();
    const animal: NewAnimal = {
      commonName: (v.commonName ?? '').trim(),
      scientificName: this.text(v.scientificName),
      family: this.text(v.family),
      taxonomicClass: this.text(v.taxonomicClass),
      isDomesticated: !!v.isDomesticated,
      lengthMmMin: this.canonical(v.lengthMin, 'length', v.lengthUnit ?? 'cm'),
      lengthMmMax: this.canonical(v.lengthMax, 'length', v.lengthUnit ?? 'cm'),
      wingspanMmMin: this.canonical(v.wingspanMin, 'wingspan', v.wingspanUnit ?? 'cm'),
      wingspanMmMax: this.canonical(v.wingspanMax, 'wingspan', v.wingspanUnit ?? 'cm'),
      legSpanMmMin: this.canonical(v.legSpanMin, 'legSpan', v.legSpanUnit ?? 'cm'),
      legSpanMmMax: this.canonical(v.legSpanMax, 'legSpan', v.legSpanUnit ?? 'cm'),
      heightMmMin: this.canonical(v.heightMin, 'height', v.heightUnit ?? 'cm'),
      heightMmMax: this.canonical(v.heightMax, 'height', v.heightUnit ?? 'cm'),
      weightGramsMin: this.canonical(v.weightMin, 'weight', v.weightUnit ?? 'kg'),
      weightGramsMax: this.canonical(v.weightMax, 'weight', v.weightUnit ?? 'kg'),
      lifespanMonthsMin: this.canonical(v.lifespanMin, 'lifespan', v.lifespanUnit ?? 'year'),
      lifespanMonthsMax: this.canonical(v.lifespanMax, 'lifespan', v.lifespanUnit ?? 'year'),
      iucnStatus: this.text(v.iucnStatus),
      iucnTaxonId: v.iucnTaxonId === null ? null : Number(v.iucnTaxonId),
      habitat: this.text((v.habitat ?? '').replace(/\s*[\r\n]+\s*/g, ' ')),
      habitatTypes: [...(v.habitatTypes ?? [])],
      rangeRegion: this.text(v.rangeRegion),
      profile: this.text(v.profile),
      sourceUrl: this.text(v.sourceUrl),
      images: this.collectImages(),
    };

    this.saving.set(true);
    this.error.set('');
    const id = this.id();
    const request = id
      ? this.animalService.update(Number(id), animal)
      : this.animalService.create(animal);
    request.subscribe({
      next: (result) => {
        this.animalCatalog.invalidate();
        if (!id && result?.status === 'pending') {
          this.cancelImports.next();
          this.importing.set(false);
          this.saving.set(false);
          this.submittedPending.set(result);
        } else {
          const createdId = result?.id;
          this.router.navigate(
            id
              ? ['/animals', id]
              : typeof createdId === 'number' && Number.isFinite(createdId) && createdId > 0
                ? ['/animals', createdId]
                : ['/animals'],
            { replaceUrl: true },
          );
        }
      },
      error: (err) => {
        this.error.set(
          err instanceof HttpErrorResponse && err.status === 403
            ? 'You do not have permission to perform this action.'
            : apiErrorMessage(err, 'Could not save animal'),
        );
        this.saving.set(false);
      },
    });
  }

  addAnother(): void {
    this.cancelImports.next();
    this.iucnStatusSourceHint.set(null);
    this.resetImageCreditState();
    this.imageRows.clear();
    this.imageRows.push(this.createImageRow());
    this.form.reset(this.initialFormValue);
    this.activeUnits = {
      length: 'cm',
      wingspan: 'cm',
      legSpan: 'cm',
      height: 'cm',
      weight: 'kg',
      lifespan: 'year',
    };
    this.originalCaptions.clear();
    this.importedValues.clear();
    this.importedImageUrl = '';
    this.savedImageUrl = '';
    this.savedScientificName = '';
    this.failedPreviews.set(new Set());
    this.importedFromWikipedia.set(false);
    this.confirmedKeys.set(new Set());
    this.baselineKeys.set(new Set());
    this.review.set(null);
    this.wikiUrl.set('');
    this.importing.set(false);
    this.importMessage.set('');
    this.importError.set('');
    this.importWarnings.set([]);
    this.error.set('');
    this.submittedPending.set(null);
  }

  private failedPreviews = signal<ReadonlySet<string>>(new Set());

  previewFailed(url: string): boolean {
    return this.failedPreviews().has(url);
  }

  markPreviewFailed(url: string): void {
    this.failedPreviews.update((urls) => new Set(urls).add(url));
  }

  canPreviewImage(key: string): boolean {
    this.imageRowsValue();
    const control = this.form.get(key);
    return !!control?.value && control.valid;
  }

  imageUrl(key: string): string {
    this.imageRowsValue();
    return (this.form.get(key)?.value ?? '').trim();
  }

  rangeInvalid(...keys: string[]): boolean {
    return keys.some((key) => {
      const control = this.form.get(key);
      return !!control && control.touched && control.invalid;
    });
  }

  rangeReversed(minKey: string): boolean {
    const reversed: string[] = this.form.errors?.['minAboveMax'] ?? [];
    return reversed.includes(minKey);
  }

  rangeErrorText(...keys: string[]): string {
    const tooSmall = keys.some((key) => {
      const control = this.form.get(key);
      return !!control && control.touched && control.hasError('tooSmallToStore');
    });
    return tooSmall
      ? 'Too small to store; use a smaller unit.'
      : 'Enter a valid range; the minimum must not exceed the maximum.';
  }

  changeUnit(kind: MeasurementKind): void {
    const config = MEASUREMENTS[kind];
    const previousUnit = this.activeUnits[kind];
    const nextUnit = this.form.get(config.unit)?.value as MeasurementUnit;
    if (previousUnit === nextUnit) return;
    for (const key of [config.min, config.max]) {
      const control = this.form.get(key);
      const value = control?.value;
      if (control && value !== null && value !== '') {
        control.setValue(
          roundInputValue(convertUnit(Number(value), kind, previousUnit, nextUnit), nextUnit),
        );
      }
    }
    this.activeUnits[kind] = nextUnit;
  }

  imageInvalid(key: string): boolean {
    const control = this.form.get(key);
    return !!control && control.touched && control.invalid;
  }

  imageCreditLookupMessage(index: number): string {
    const row = this.imageRows.at(index) as FormGroup;
    return this.imageCreditLookupMessages().get(row) ?? '';
  }

  lookupImageCredit(index: number): void {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    if (!row) return;

    const url = this.text(row.get('url')?.value as string | null);
    if (!url || !isImageCreditLookupUrl(url)) return;
    if (
      IMAGE_CREDIT_FIELDS.every(
        (field) => this.text(row.get(field)?.value as string | null) !== null,
      )
    ) {
      return;
    }

    const role = this.injector.get(AdminKeyService).role();
    if (role !== 'admin' && role !== 'tester') return;
    if (this.pendingImageCreditLookups.get(row) === url) return;

    this.setImageCreditLookupMessage(row, '');
    this.pendingImageCreditLookups.set(row, url);
    const finish = () => {
      if (this.pendingImageCreditLookups.get(row) === url) {
        this.pendingImageCreditLookups.delete(row);
      }
    };

    this.animalService
      .lookupImagesCredit(url)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (
            !this.imageRows.controls.includes(row) ||
            this.text(row.get('url')?.value as string | null) !== url
          ) {
            return;
          }

          const resolvedUrl = this.text(result.url);
          if (!resolvedUrl) return;

          const values: ImageCreditValues = {};
          for (const field of IMAGE_CREDIT_FIELDS) {
            const control = row.get(field);
            const value = this.text(result[field]);
            if (control && !this.text(control.value as string | null) && value) {
              control.setValue(value);
              values[field] = value;
            }
          }

          this.imageCreditLookups.set(row, { resolvedUrl, values });
          if (resolvedUrl !== url) row.get('url')?.setValue(resolvedUrl);
        },
        error: (error) => {
          finish();
          if (
            this.imageRows.controls.includes(row) &&
            this.text(row.get('url')?.value as string | null) === url
          ) {
            this.setImageCreditLookupMessage(row, this.imageCreditLookupErrorMessage(error));
          }
        },
        complete: finish,
      });
  }

  importFromWikipedia(): void {
    const url = this.wikiUrl().trim();
    if (!url) return;
    this.importing.set(true);
    this.importMessage.set('');
    this.importError.set('');
    this.importWarnings.set([]);
    this.animalService
      .importFromWikipedia(url)
      .pipe(takeUntil(this.cancelImports), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          const filled = this.applyImport(data);
          const count = new Intl.NumberFormat('en').format(filled);
          const suffix = pluralWord(filled, {
            one: ' field from Wikipedia. Check it before saving.',
            other: ' fields from Wikipedia. Check them before saving.',
          });
          this.importMessage.set(
            filled > 0
              ? `Filled in ${count}${suffix}`
              : 'Wikipedia had nothing to fill in for this animal.',
          );
          this.importWarnings.set(data.warnings ?? []);
          this.importing.set(false);
        },
        error: (err) => {
          this.importError.set(
            isRateLimited(err)
              ? this.rateLimitText(err)
              : typeof err.error === 'string' && err.error
                ? err.error
                : 'Could not load that Wikipedia page.',
          );
          this.importing.set(false);
        },
      });
  }

  private applyImport(data: WikipediaImport): number {
    const keys = [
      'commonName',
      'scientificName',
      'family',
      'taxonomicClass',
      'iucnStatus',
      'habitat',
      'rangeRegion',
      'profile',
    ] as const;
    let filled = 0;
    for (const key of keys) {
      const control = this.form.get(key);
      if (!control) continue;
      const value = data[key];
      if (value !== null && value !== undefined && value !== '') {
        control.setValue(value as never);
        this.importedValues.set(key, value);
        filled++;
      } else if (this.importedValues.has(key)) {
        const previous = this.importedValues.get(key);
        if (this.sameValue(control.value, previous)) {
          control.setValue((typeof previous === 'number' ? null : '') as never);
        }
        this.importedValues.delete(key);
      }
    }
    const taxonIdControl = this.form.controls.iucnTaxonId;
    if (data.iucnTaxonId !== null && data.iucnTaxonId !== undefined) {
      taxonIdControl.setValue(data.iucnTaxonId);
      this.importedValues.set('iucnTaxonId', data.iucnTaxonId);
      filled++;
    } else if (this.importedValues.has('iucnTaxonId')) {
      const previous = this.importedValues.get('iucnTaxonId');
      if (this.sameValue(taxonIdControl.value, previous)) taxonIdControl.setValue(null);
      this.importedValues.delete('iucnTaxonId');
    }
    filled += this.applyMeasurementImport(
      'length',
      data.lengthMmMin ?? null,
      data.lengthMmMax ?? null,
    );
    filled += this.applyMeasurementImport(
      'height',
      data.heightMmMin ?? null,
      data.heightMmMax ?? null,
    );
    filled += this.applyMeasurementImport(
      'weight',
      data.weightGramsMin ?? null,
      data.weightGramsMax ?? null,
    );
    filled += this.applyMeasurementImport(
      'lifespan',
      data.lifespanMonthsMin ?? null,
      data.lifespanMonthsMax ?? null,
    );
    if (data.sourceUrl) this.form.controls.sourceUrl.setValue(data.sourceUrl);
    const firstRow = this.imageRows.at(0) as FormGroup;
    const imageControl = firstRow.get('url');

    if (!imageControl) return filled;
    const current = (imageControl.value ?? '').trim();

    if (
      !current ||
      current === this.importedImageUrl ||
      (current === this.savedImageUrl && (data.scientificName ?? '') !== this.savedScientificName)
    ) {
      const next = (data.imageUrl ?? '').trim();
      if (next !== current) {
        imageControl.setValue(next);
        imageControl.markAsUntouched();
        this.failedPreviews.update((urls) => {
          const remaining = new Set(urls);
          remaining.delete(next);
          return remaining;
        });
      }
      this.importedImageUrl = next;
      if (next) {
        filled++;
      }
      filled += this.applyImportedImageCredits(
        firstRow,
        next
          ? data
          : { attribution: null, sourcePageUrl: null, licenseName: null, licenseUrl: null },
      );
    }
    if (filled > 0) this.importedFromWikipedia.set(true);
    return filled;
  }

  private applyImportedImageCredits(
    row: FormGroup,
    data: Pick<WikipediaImport, ImageCreditField>,
  ): number {
    const imported = this.importedImageCredits.get(row) ?? {};
    let filled = 0;

    for (const field of IMAGE_CREDIT_FIELDS) {
      const control = row.get(field);
      if (!control) continue;

      const current = this.text(control.value as string | null);
      const previous = imported[field];
      if (current && (previous === undefined || !this.sameValue(current, previous))) {
        if (previous !== undefined) delete imported[field];
        continue;
      }

      const value = this.text(data[field]);
      control.setValue(value ?? '');
      if (value) {
        imported[field] = value;
        filled++;
      } else {
        delete imported[field];
      }
    }

    if (Object.keys(imported).length > 0) this.importedImageCredits.set(row, imported);
    else this.importedImageCredits.delete(row);
    return filled;
  }

  private applyMeasurementImport(
    kind: MeasurementKind,
    min: number | null,
    max: number | null,
  ): number {
    const config = MEASUREMENTS[kind];
    for (const [key, value] of [
      [config.min, min],
      [config.max, max],
    ] as const) {
      if (value === null && this.importedValues.has(key)) {
        const previous = this.importedValues.get(key) as number;
        const displayedPrevious = roundInputValue(
          fromCanonical(previous, kind, this.activeUnits[kind]),
          this.activeUnits[kind],
        );
        const control = this.form.get(key);
        if (this.sameValue(control?.value, displayedPrevious)) control?.setValue(null);
        this.importedValues.delete(key);
      }
    }
    if (min === null && max === null) return 0;

    const unit = chooseDisplayUnit(kind, min, max);
    this.form.get(config.unit)?.setValue(unit);
    this.changeUnit(kind);
    let filled = 0;
    for (const [key, value] of [
      [config.min, min],
      [config.max, max],
    ] as const) {
      if (value !== null) {
        this.form.get(key)?.setValue(roundInputValue(fromCanonical(value, kind, unit), unit));
        this.importedValues.set(key, value);
        filled++;
      }
    }
    return filled;
  }

  private setMeasurementValues(
    kind: MeasurementKind,
    min: number | null,
    max: number | null,
  ): void {
    const config = MEASUREMENTS[kind];
    const unit = chooseDisplayUnit(kind, min, max);
    this.form.get(config.unit)?.setValue(unit);
    this.activeUnits[kind] = unit;
    this.form.get(config.min)?.setValue(roundInputValue(fromCanonical(min, kind, unit), unit));
    this.form.get(config.max)?.setValue(roundInputValue(fromCanonical(max, kind, unit), unit));
  }

  private canonical(
    value: number | null,
    kind: MeasurementKind,
    unit: MeasurementUnit,
  ): number | null {
    return value === null ? null : toCanonical(value, kind, unit);
  }

  private plausibilityInput(imported = this.importedFromWikipedia()): PlausibilityInput {
    const value = this.form.getRawValue();
    const lengthUnit = value.lengthUnit ?? 'cm';
    const legSpanUnit = value.legSpanUnit ?? 'cm';
    const heightUnit = value.heightUnit ?? 'cm';
    const weightUnit = value.weightUnit ?? 'kg';
    const lifespanUnit = value.lifespanUnit ?? 'year';
    return {
      taxonomicClass: this.text(value.taxonomicClass),
      lengthMmMin: this.canonical(value.lengthMin, 'length', lengthUnit),
      lengthMmMax: this.canonical(value.lengthMax, 'length', lengthUnit),
      wingspanMmMin: this.canonical(value.wingspanMin, 'wingspan', value.wingspanUnit ?? 'cm'),
      wingspanMmMax: this.canonical(value.wingspanMax, 'wingspan', value.wingspanUnit ?? 'cm'),
      legSpanMmMin: this.canonical(value.legSpanMin, 'legSpan', legSpanUnit),
      legSpanMmMax: this.canonical(value.legSpanMax, 'legSpan', legSpanUnit),
      heightMmMin: this.canonical(value.heightMin, 'height', heightUnit),
      heightMmMax: this.canonical(value.heightMax, 'height', heightUnit),
      weightGramsMin: this.canonical(value.weightMin, 'weight', weightUnit),
      weightGramsMax: this.canonical(value.weightMax, 'weight', weightUnit),
      lifespanMonthsMin: this.canonical(value.lifespanMin, 'lifespan', lifespanUnit),
      lifespanMonthsMax: this.canonical(value.lifespanMax, 'lifespan', lifespanUnit),
      lengthUnit: lengthUnit as PlausibilityInput['lengthUnit'],
      wingspanUnit: (value.wingspanUnit ?? 'cm') as PlausibilityInput['wingspanUnit'],
      legSpanUnit: legSpanUnit as PlausibilityInput['legSpanUnit'],
      heightUnit: heightUnit as PlausibilityInput['heightUnit'],
      weightUnit: weightUnit as PlausibilityInput['weightUnit'],
      lifespanUnit: lifespanUnit as PlausibilityInput['lifespanUnit'],
      habitat: this.text(value.habitat),
      rangeRegion: this.text(value.rangeRegion),
      imported,
    };
  }

  private controlForPlausibilityField(field: PlausibilityField): string | null {
    const controls: Partial<Record<PlausibilityField, string>> = {
      taxonomicClass: 'taxonomicClass',
      length: 'lengthMax',
      wingspan: 'wingspanMax',
      legSpan: 'legSpanMax',
      height: 'heightMax',
      weight: 'weightMax',
      lifespan: 'lifespanMax',
      habitat: 'habitat',
      rangeRegion: 'rangeRegion',
    };
    return controls[field] ?? null;
  }

  private focusReviewPanel(): void {
    afterNextRender(
      () => {
        const panel = this.elementRef.nativeElement.querySelector(
          '.plausibility-panel',
        ) as HTMLElement | null;
        panel?.scrollIntoView?.({ block: 'center' });
        panel?.focus();
      },
      { injector: this.injector },
    );
  }

  private focusControlAfterRender(controlName: string): void {
    afterNextRender(
      () => {
        const control = this.elementRef.nativeElement.querySelector(
          `[formControlName="${controlName}"]`,
        ) as HTMLElement | null;
        control?.scrollIntoView?.({ block: 'center' });
        control?.focus();
        if (control instanceof HTMLInputElement) control.select();
      },
      { injector: this.injector },
    );
  }

  private createImageRow(): FormGroup {
    const row = this.fb.group({
      url: ['', [Validators.maxLength(500), Validators.pattern(/^https:\/\/\S+$/)]],
      attribution: ['', [Validators.maxLength(500)]],
      sourcePageUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https:\/\/\S+$/)]],
      licenseName: ['', [Validators.maxLength(80)]],
      licenseUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https:\/\/\S+$/)]],
    });
    const urlControl = row.get('url');
    let previousUrl = String(urlControl?.value ?? '');
    urlControl?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value: string | null) => {
        const url = value ?? '';
        this.failedPreviews.update((failed) => {
          const updated = new Set(failed);
          updated.delete(previousUrl);
          updated.delete(url);
          return updated;
        });
        if (url !== previousUrl) this.onImageUrlChanged(row, url);
        previousUrl = url;
      });
    return row;
  }

  addImageRow(): void {
    this.imageRows.push(this.createImageRow());
  }

  moveImageRow(from: number, to: number): void {
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= this.imageRows.length ||
      to >= this.imageRows.length
    ) {
      return;
    }

    const row = this.imageRows.at(from);
    this.imageRows.removeAt(from);
    this.imageRows.insert(to, row);
  }

  swapWithMainImage(index: number): void {
    if (!Number.isInteger(index) || index <= 0 || index >= this.imageRows.length) return;

    const mainRow = this.imageRows.at(0);
    const selectedRow = this.imageRows.at(index);
    this.imageRows.removeAt(index);
    this.imageRows.removeAt(0);
    this.imageRows.insert(0, selectedRow);
    this.imageRows.insert(index, mainRow);
    this.form.markAsDirty();

    afterNextRender(
      () => {
        const mainPhotoInput = this.elementRef.nativeElement.querySelector(
          '.image-row input[formControlName="url"]',
        ) as HTMLInputElement | null;
        mainPhotoInput?.focus();
      },
      { injector: this.injector },
    );
  }

  startImageDrag(event: DragEvent, index: number): void {
    if (!event.dataTransfer) return;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
    this.draggedImageIndex.set(index);
    this.trackImageDrag(event);
  }

  imageDragOver(event: DragEvent, index: number): void {
    event.preventDefault();
    if (this.draggedImageIndex() !== null) {
      this.dropTargetImageIndex.set(index);
      this.trackImageDrag(event);
    }
  }

  dropImage(event: DragEvent, index: number): void {
    event.preventDefault();
    const from = this.draggedImageIndex();
    if (from !== null) this.moveImageRow(from, index);
    this.clearImageDrag();
  }

  endImageDrag(): void {
    this.clearImageDrag();
  }

  private clearImageDrag(): void {
    this.stopImageDragAutoScroll();
    this.draggedImageIndex.set(null);
    this.dropTargetImageIndex.set(null);
  }

  private trackImageDrag(event: DragEvent): void {
    this.imageDragClientY = event.clientY;
    if (!this.imageDragListenersActive) {
      this.document.addEventListener('dragover', this.onImageDragOverDocument, true);
      this.document.addEventListener('dragleave', this.onImageDragLeaveDocument, true);
      this.imageDragListenersActive = true;
    }
    this.scheduleImageDragAutoScroll();
  }

  private scheduleImageDragAutoScroll(): void {
    const view = this.document.defaultView;
    if (!view || this.imageDragFrame !== null || this.draggedImageIndex() === null) return;

    this.imageDragFrame = view.requestAnimationFrame(() => {
      this.imageDragFrame = null;
      if (this.draggedImageIndex() === null) return;

      if (this.imageDragClientY !== null) {
        const delta = imageDragAutoScrollDelta(this.imageDragClientY, view.innerHeight);
        if (delta !== 0) this.scrollImageDragViewport(delta, view);
      }

      this.scheduleImageDragAutoScroll();
    });
  }

  private scrollImageDragViewport(delta: number, view: Window): void {
    let remaining = delta;
    let ancestor =
      this.elementRef.nativeElement.querySelector('fieldset.images')?.parentElement ?? null;

    while (ancestor && Math.abs(remaining) > 0) {
      const style = view.getComputedStyle(ancestor);
      const scrollable = /auto|scroll|overlay/.test(`${style.overflow} ${style.overflowY}`);
      const maxScroll = ancestor.scrollHeight - ancestor.clientHeight;
      if (scrollable && maxScroll > 0) {
        const available = remaining < 0 ? ancestor.scrollTop : maxScroll - ancestor.scrollTop;
        const amount = Math.min(Math.abs(remaining), Math.max(0, available));
        if (amount > 0) {
          const movement = Math.sign(remaining) * amount;
          ancestor.scrollTop += movement;
          remaining -= movement;
        }
      }
      ancestor = ancestor.parentElement;
    }

    if (remaining !== 0) view.scrollBy(0, remaining);
  }

  private stopImageDragAutoScroll(): void {
    if (this.imageDragListenersActive) {
      this.document.removeEventListener('dragover', this.onImageDragOverDocument, true);
      this.document.removeEventListener('dragleave', this.onImageDragLeaveDocument, true);
      this.imageDragListenersActive = false;
    }

    const view = this.document.defaultView;
    if (view && this.imageDragFrame !== null) view.cancelAnimationFrame(this.imageDragFrame);
    this.imageDragFrame = null;
    this.imageDragClientY = null;
  }

  removeImageRow(index: number): void {
    if (index > 0 && index < this.imageRows.length) {
      const row = this.imageRows.at(index) as FormGroup;
      this.imageRows.removeAt(index);
      this.importedImageCredits.delete(row);
      this.imageCreditLookups.delete(row);
      this.pendingImageCreditLookups.delete(row);
      this.setImageCreditLookupMessage(row, '');
    }
  }

  get imageRows(): FormArray {
    return this.form.get('images') as FormArray;
  }

  private loadAnimal(id: number): void {
    this.loadingAnimal.set(true);
    this.iucnStatusSourceHint.set(null);
    this.error.set('');
    this.resetImageCreditState();
    forkJoin({
      animal: this.animalService.getById(id),
      images: this.animalService.getImages(id),
    }).subscribe({
      next: ({ animal, images }) => {
        const assessmentYear = animal.iucnAssessmentYear;
        this.iucnStatusSourceHint.set(
          animal.iucnStatusSource === 'iucn-red-list'
            ? `From the IUCN Red List${assessmentYear !== null && assessmentYear !== undefined ? ` (assessed ${assessmentYear})` : ''}. It is refreshed when you save, so a typed change will be replaced.`
            : null,
        );
        this.form.patchValue({
          commonName: animal.commonName,
          scientificName: animal.scientificName ?? '',
          family: animal.family ?? '',
          taxonomicClass: animal.taxonomicClass ?? '',
          isDomesticated: animal.isDomesticated,
          iucnStatus: animal.iucnStatus ?? '',
          iucnTaxonId: animal.iucnTaxonId ?? null,
          habitat: animal.habitat ?? '',
          habitatTypes: [...(animal.habitatTypes ?? [])],
          rangeRegion: animal.rangeRegion ?? '',
          profile: animal.profile ?? '',
          sourceUrl: animal.sourceUrl ?? '',
        });
        this.setMeasurementValues('length', animal.lengthMmMin, animal.lengthMmMax);
        this.setMeasurementValues(
          'wingspan',
          animal.wingspanMmMin ?? null,
          animal.wingspanMmMax ?? null,
        );
        this.setMeasurementValues(
          'legSpan',
          animal.legSpanMmMin ?? null,
          animal.legSpanMmMax ?? null,
        );
        this.setMeasurementValues('height', animal.heightMmMin, animal.heightMmMax);
        this.setMeasurementValues('weight', animal.weightGramsMin, animal.weightGramsMax);
        this.setMeasurementValues('lifespan', animal.lifespanMonthsMin, animal.lifespanMonthsMax);
        this.baselineKeys.set(
          new Set(
            checkAnimalPlausibility(this.plausibilityInput(false)).map((warning) => warning.key),
          ),
        );
        this.originalCaptions.clear();
        this.imageRows.clear();
        for (const image of images) {
          const row = this.createImageRow();
          row.patchValue({
            url: image.url,
            attribution: image.attribution ?? '',
            sourcePageUrl: image.sourcePageUrl ?? '',
            licenseName: image.licenseName ?? '',
            licenseUrl: image.licenseUrl ?? '',
          });
          this.imageRows.push(row);
          this.originalCaptions.set(image.url, image.caption);
        }
        if (this.imageRows.length === 0) this.imageRows.push(this.createImageRow());

        this.savedScientificName = animal.scientificName ?? '';
        this.savedImageUrl = this.imageRows.at(0).get('url')?.value ?? '';
        this.failedPreviews.set(new Set());

        this.loadingAnimal.set(false);
      },
      error: () => {
        this.error.set('Could not load this animal.');
        this.failedPreviews.set(new Set());
        this.loadingAnimal.set(false);
      },
    });
  }

  private collectImages(): NewAnimalImage[] {
    const images: NewAnimalImage[] = [];
    for (const field of this.imageRows.controls) {
      const url = this.text(field.get('url')?.value as string | null);
      if (url != null) {
        const caption = this.originalCaptions.has(url) ? this.originalCaptions.get(url)! : null;
        images.push({
          kind: 'unspecified',
          url,
          caption,
          attribution: this.text(field.get('attribution')?.value as string | null),
          sourcePageUrl: this.text(field.get('sourcePageUrl')?.value as string | null),
          licenseName: this.text(field.get('licenseName')?.value as string | null),
          licenseUrl: this.text(field.get('licenseUrl')?.value as string | null),
        });
      }
    }
    return images;
  }

  private onImageUrlChanged(row: FormGroup, value: string): void {
    const lookup = this.imageCreditLookups.get(row);
    if (lookup && value.trim() !== lookup.resolvedUrl) {
      for (const [field, filledValue] of Object.entries(lookup.values)) {
        const control = row.get(field);
        if (control && this.sameValue(control.value, filledValue)) control.setValue('');
      }
      this.imageCreditLookups.delete(row);
    }

    this.setImageCreditLookupMessage(row, '');
  }

  private setImageCreditLookupMessage(row: FormGroup, message: string): void {
    this.imageCreditLookupMessages.update((messages) => {
      const next = new Map(messages);
      if (message) next.set(row, message);
      else next.delete(row);
      return next;
    });
  }

  private resetImageCreditState(): void {
    this.importedImageCredits.clear();
    this.imageCreditLookups.clear();
    this.pendingImageCreditLookups.clear();
    this.imageCreditLookupMessages.set(new Map());
  }

  private imageCreditLookupErrorMessage(error: unknown): string {
    if (
      error instanceof HttpErrorResponse &&
      typeof error.error?.detail === 'string' &&
      error.error.detail.trim()
    ) {
      return error.error.detail.trim();
    }
    return apiErrorMessage(error, 'Could not look up image credit.');
  }

  private rateLimitText(err: HttpErrorResponse): string {
    const seconds = retryAfterSeconds(err);
    const when =
      seconds === null
        ? 'in a minute'
        : `in ${new Intl.NumberFormat('en').format(seconds)} ${pluralWord(seconds, { one: 'second', other: 'seconds' })}`;
    return `Too many lookups. Try again ${when}.`;
  }

  private sameValue(a: unknown, b: unknown): boolean {
    return String(a ?? '').trim() === String(b ?? '').trim();
  }

  private normalize(value: string | null | undefined): string {
    return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  private text(value: string | null | undefined): string | null {
    const trimmed = (value ?? '').trim();
    return trimmed.length > 0 ? trimmed : null;
  }
}
