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
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdminKeyService } from '../admin/admin-key.service';
import { AnimalService, type ImageCreditLookup } from '../shared/animal.service';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import {
  FormOptionsService,
  type FormOptions,
  type FormRangeArea,
} from '../shared/form-options.service';
import {
  ACTIVITY_PATTERN_OPTIONS,
  DANGER_LEVEL_OPTIONS,
  RANGE_KIND_OPTIONS,
  SKITTISHNESS_OPTIONS,
  type ActivityPattern,
  type Animal,
  type AnimalFactSource,
  type DangerLevel,
  type NewAnimal,
  type NewAnimalImage,
  type RangeKind,
  type Skittishness,
} from '../animal-model/animal.model';
import type { AnimalImage } from '../animal-model/animal-image.model';
import {
  type RangeSuggestion,
  type RangeSuggestionSourceKey,
  type RangeSourcesTried,
  type WikipediaImport,
} from '../animal-model/wikipedia-import.model';
import type { AiTextDraft, AiTextDraftSource } from '../animal-model/ai-text-draft.model';
import { HttpErrorResponse } from '@angular/common/http';
import type { CommonsPhotoCandidate } from '../animal-model/commons-candidate.model';
import { isRateLimited, retryAfterSeconds } from '../shared/rate-limit';
import { displayLabel } from '../shared/display-labels';
import { shouldShowScientificName } from '../shared/scientific-name';
import { pluralWord } from '../shared/plural';
import { apiErrorMessage } from '../shared/api-error';
import { HABITAT_TYPES, MAX_HABITAT_TYPES } from '../shared/habitat-types';
import { LOW_RESOLUTION_WIDTH, photoKeys } from '../shared/photo-identity';
import { ImageLightbox, type ImageLightboxImage } from '../shared/image-lightbox/image-lightbox';
import { wikimediaEnlargedUrl } from '../shared/wikimedia-image';
import { ConfirmDialog } from '../shared-form/confirm-dialog/confirm-dialog';
import { MeasurementRangeFields } from '../shared-form/measurement-range-fields/measurement-range-fields';
import { imageDragAutoScrollDelta } from '../shared-form/image-drag-auto-scroll';
import { buildAiTextDraftRequest, normalizeDraftName } from './ai-draft';
import { composeProfile, FUN_FACT_MARKER, splitProfile } from '../shared/profile';
import { heightMeasurementLabel, isMeasurementVisibleForClass } from '../shared/measurement-fields';
import { normalizeEndemicRange } from '../shared/endemic-range';
import { CommonsPhotoPicker } from '../shared-form/commons-photo-picker/commons-photo-picker';
import {
  checkAnimalPlausibility,
  type PlausibilityField,
  type PlausibilityInput,
  type PlausibilityWarning,
} from './animal-plausibility';
import {
  chooseDisplayUnit,
  convertUnit,
  fromCanonical,
  maxInUnit,
  MeasurementKind,
  MeasurementUnit,
  toCanonical,
} from '../shared-form/unit-conversion';

const MEASUREMENTS: Record<MeasurementKind, { min: string; max: string; unit: string }> = {
  length: { min: 'lengthMin', max: 'lengthMax', unit: 'lengthUnit' },
  wingspan: { min: 'wingspanMin', max: 'wingspanMax', unit: 'wingspanUnit' },
  legSpan: { min: 'legSpanMin', max: 'legSpanMax', unit: 'legSpanUnit' },
  height: { min: 'heightMin', max: 'heightMax', unit: 'heightUnit' },
  weight: { min: 'weightMin', max: 'weightMax', unit: 'weightUnit' },
  lifespan: { min: 'lifespanMin', max: 'lifespanMax', unit: 'lifespanUnit' },
};

const DEFAULT_MEASUREMENT_ROWS: MeasurementKind[] = ['length', 'height', 'weight', 'lifespan'];

const rangeRules = (kind: MeasurementKind): ValidatorFn[] => [
  Validators.min(0),
  (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (value === null || value === undefined || value === '') return null;
    const unit = control.parent?.get(MEASUREMENTS[kind].unit)?.value as MeasurementUnit | undefined;
    if (unit === undefined) return null;
    const actual = Number(value);
    if (!Number.isFinite(actual)) return { number: true };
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

type AiDraftOrigin = 'fill-in' | 'redraft';
type AiDraftNameField = 'commonName' | 'scientificName';
type FormSection = 'general' | 'game' | 'habitat' | 'photos';

interface AiDraftNameSuggestion {
  field: AiDraftNameField;
  value: string;
}

interface SafeAiDraftSource extends AiTextDraftSource {
  host: string;
}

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

interface AppliedRangeSuggestion {
  suggestion: RangeSuggestion;
  rangeKind: RangeKind;
  rangeRegion: string | null;
  rangeAreas: string[];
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

function apiValidationMessage(error: unknown, field: string): string | null {
  if (!(error instanceof HttpErrorResponse) || error.status !== 400) return null;
  const validationErrors = error.error?.errors;
  if (!validationErrors || typeof validationErrors !== 'object') return null;
  const messages = Object.entries(validationErrors).find(
    ([key]) => key.toLowerCase() === field.toLowerCase(),
  )?.[1];
  const message = Array.isArray(messages)
    ? messages.find(
        (candidate): candidate is string =>
          typeof candidate === 'string' && candidate.trim().length > 0,
      )
    : messages;
  return typeof message === 'string' ? message.trim() || null : null;
}

@Component({
  selector: 'app-animal-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CommonsPhotoPicker,
    ImageLightbox,
    ConfirmDialog,
    MeasurementRangeFields,
  ],
  templateUrl: './animal-form.html',
  styleUrls: [
    '../shared-form/animal-form.css',
    '../shared-form/animal-form-controls.css',
    '../shared-form/animal-form-range.css',
  ],
})
export class AnimalForm {
  protected readonly displayLabel = displayLabel;
  protected readonly shouldShowScientificName = shouldShowScientificName;
  private readonly collapsedFormSections = signal<ReadonlySet<FormSection>>(new Set());
  id = input<string>();
  draggedImageIndex = signal<number | null>(null);
  dropTargetImageIndex = signal<number | null>(null);

  private readonly document = inject(DOCUMENT);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);
  private readonly formImageLightbox = viewChild<ImageLightbox>('formImageLightbox');
  private readonly commonsPhotoPicker = viewChild(CommonsPhotoPicker);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private animalService = inject(AnimalService);
  private animalCatalog = inject(AnimalCatalogService);
  private formOptionsService = inject(FormOptionsService);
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

  readonly formOptions = signal<FormOptions | null>(null);
  readonly formOptionsLoading = signal(true);
  readonly formOptionsError = signal(false);
  readonly endemicPlaces = signal<string[]>([]);
  private readonly endemicPlacesLoaded = signal(false);
  readonly activeEndemicSuggestion = signal(0);
  private readonly endemicSuggestionsDismissed = signal(false);
  readonly dangerLevelOptions = DANGER_LEVEL_OPTIONS;
  readonly activityPatternOptions = ACTIVITY_PATTERN_OPTIONS;
  readonly skittishnessOptions = SKITTISHNESS_OPTIONS;
  readonly rangeKindOptions = RANGE_KIND_OPTIONS;
  readonly handlingOptions = [
    { value: '', label: 'Unknown' },
    { value: 'true', label: 'Yes' },
    { value: 'false', label: 'No' },
  ] as const;
  readonly habitatTypes = computed(() => this.formOptions()?.habitatTypes ?? []);
  readonly maxHabitatTypes = computed(() => this.formOptions()?.maxHabitatTypes ?? 0);
  readonly maxImages = computed(() => this.formOptions()?.maxImages ?? 10);
  readonly measurementKinds: MeasurementKind[] = [
    'length',
    'wingspan',
    'legSpan',
    'height',
    'weight',
    'lifespan',
  ];
  readonly measurementLabels: Record<MeasurementKind, string> = {
    length: 'Length',
    wingspan: 'Wingspan',
    legSpan: 'Leg span',
    height: 'Height',
    weight: 'Weight',
    lifespan: 'Lifespan',
  };
  readonly measurementFormOrder: MeasurementKind[] = [
    'length',
    'height',
    'weight',
    'lifespan',
    'wingspan',
    'legSpan',
  ];
  readonly measurementRows = signal<MeasurementKind[]>([]);
  readonly unknownFacts = signal<ReadonlySet<MeasurementKind>>(new Set());
  readonly addFactMenuOpen = signal(false);
  readonly addableFacts = computed(() =>
    this.measurementFormOrder.filter(
      (kind) =>
        !this.measurementRows().includes(kind) &&
        (kind !== 'wingspan' || this.showWingspan()) &&
        (kind !== 'legSpan' || this.showLegSpan()),
    ),
  );
  readonly selectedRangeAreas = signal<string[]>([]);
  private readonly rangeAreasChanged = signal(false);
  readonly rangeSuggestion = signal<RangeSuggestion | null>(null);
  readonly rangeSourcesTried = signal<RangeSourcesTried[]>([]);
  readonly rangeSuggestionDismissed = signal(false);
  readonly rangeSuggestionShowAllCountries = signal(false);
  readonly rangeSuggestionMessage = signal('');
  readonly rangeSuggestionNeedsManualRegion = signal(false);
  readonly rangeSuggestionConfirmOpen = signal(false);
  readonly pendingRangeSuggestion = signal<RangeSuggestion | null>(null);
  readonly submitAttempted = signal(false);
  readonly invalidFieldCount = signal(0);
  readonly photoFocusErrors = signal<ReadonlySet<FormGroup>>(new Set());
  readonly lookupResults = signal<ReadonlyMap<FormGroup, ImageCreditLookup>>(new Map());
  readonly commonsPhotoPickerOpen = signal(false);
  readonly commonsPhotoPickerStatus = signal('');
  readonly formLightboxImage = signal<ImageLightboxImage | null>(null);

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
  wikiHabitatSuggested = signal(false);
  drafting = signal(false);
  draftApplied = signal(false);
  draftHint = signal('');
  draftError = signal('');
  draftWarnings = signal<string[]>([]);
  draftSources = signal<AiTextDraftSource[]>([]);
  draftNameSuggestions = signal<AiDraftNameSuggestion[]>([]);
  pendingDraft = signal<AiTextDraft | null>(null);
  error = signal('');
  scientificNameConflict = signal('');
  importedFromWikipedia = signal(false);
  review = signal<{ queue: PlausibilityWarning[]; index: number } | null>(null);
  private confirmedKeys = signal<ReadonlySet<string>>(new Set());
  private baselineKeys = signal<ReadonlySet<string>>(new Set());

  private originalCaptions = new Map<string, string | null>();
  private importedImageUrl = '';
  private savedImageUrl = '';
  private savedScientificName = '';
  private appliedRangeSuggestion: AppliedRangeSuggestion | null = null;
  private existingFactSources: AnimalFactSource[] = [];
  private importedValues = new Map<string, unknown>();
  private importedImageCredits = new Map<FormGroup, ImageCreditValues>();
  private imageCreditLookups = new Map<FormGroup, ImageCreditLookupState>();
  private originalImages = new Map<string, AnimalImage>();
  private existingImageOpenverseIds = new Map<FormGroup, string>();
  private loadedImageUrls = new Set<string>();
  private readonly imageRowKeys = new WeakMap<FormGroup, number>();
  private nextImageRowKey = 0;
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
      iucnStatus: ['', Validators.required],
      iucnTaxonId: [null as number | null, positiveInteger],
      habitatTypes: this.fb.nonNullable.control<string[]>([], [Validators.required]),
      rangeKind: ['foundIn' as RangeKind],
      rangeRegion: ['', [Validators.required, Validators.maxLength(255)]],
      dangerLevel: [''],
      activityPattern: [''],
      skittishness: [''],
      handlingOk: [''],
      profile: [FUN_FACT_MARKER, Validators.maxLength(20000)],
      sourceUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https:\/\/\S+$/)]],
      images: this.fb.array([this.createImageRow()]),
    },
    { validators: minNotAboveMax },
  );
  private imageRowsValue = toSignal(this.imageRows.valueChanges, {
    initialValue: this.imageRows.value,
  });
  readonly currentPhotoCount = computed(() => {
    this.imageRowsValue();
    return this.imageRows.controls.filter((row) => this.text(row.get('url')?.value) !== null)
      .length;
  });
  readonly currentPhotoKeys = computed(() => {
    this.imageRowsValue();
    const lookups = this.lookupResults();
    const keys = new Set<string>();
    for (const row of this.imageRows.controls) {
      const url = this.text(row.get('url')?.value);
      if (!url) continue;
      const openverseId = this.existingImageOpenverseIds.get(row) ?? lookups.get(row)?.openverseId;
      for (const key of photoKeys(url, openverseId)) keys.add(key);
    }
    return keys;
  });
  private duplicatePhotoPositions = computed(() => {
    this.imageRowsValue();
    const lookups = this.lookupResults();
    const firstPositions = new Map<string, number>();
    const duplicates = new Map<number, number>();
    for (const [index, row] of this.imageRows.controls.entries()) {
      const url = this.text(row.get('url')?.value);
      if (!url) continue;
      const openverseId = this.existingImageOpenverseIds.get(row) ?? lookups.get(row)?.openverseId;
      const keys = photoKeys(url, openverseId);
      for (const key of keys) {
        const previousIndex = firstPositions.get(key);
        if (previousIndex !== undefined) {
          duplicates.set(index, previousIndex);
          break;
        }
      }
      for (const key of keys) {
        if (!firstPositions.has(key)) firstPositions.set(key, index);
      }
    }
    return duplicates;
  });
  private formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  readonly endemicPlaceSuggestions = computed(() => {
    this.formValue();
    if (!this.isEndemicAutocomplete() || this.endemicSuggestionsDismissed()) return [];
    const query = this.foldSearch(this.form.controls.rangeRegion.value ?? '');
    if (!query) return [];
    const matches = this.endemicPlaces()
      .map((place) => normalizeEndemicRange(place) ?? place)
      .filter((place) => this.foldSearch(place).includes(query));
    if (matches.some((place) => this.foldSearch(place) === query)) return [];
    return matches.slice(0, 8);
  });
  habitatTypesFull = computed(() => {
    this.formValue();
    return this.form.controls.habitatTypes.value.length >= this.maxHabitatTypes();
  });
  showWingspan = computed(() => {
    this.formValue();
    const value = this.form.getRawValue();
    return isMeasurementVisibleForClass(
      'wingspan',
      value.taxonomicClass,
      value.wingspanMin,
      value.wingspanMax,
    );
  });
  showLegSpan = computed(() => {
    this.formValue();
    const value = this.form.getRawValue();
    return isMeasurementVisibleForClass(
      'legSpan',
      value.taxonomicClass,
      value.legSpanMin,
      value.legSpanMax,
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
    code:
      | 'lifespanInMonthsHint'
      | 'classMissing'
      | 'missingAfterImport'
      | 'rangeHasPrefix'
      | 'endemicRangeTooDetailed',
  ): PlausibilityWarning | undefined {
    return this.plausibility().find((warning) => warning.code === code);
  }

  blockNewline(event: Event): void {
    const keyboardEvent = event as KeyboardEvent;
    if (keyboardEvent.key === 'Enter' && !keyboardEvent.isComposing) keyboardEvent.preventDefault();
  }

  rangeKind(): RangeKind {
    return this.form.controls.rangeKind.value === 'endemicTo' ? 'endemicTo' : 'foundIn';
  }

  selectRangeKind(kind: RangeKind): void {
    this.form.controls.rangeKind.setValue(kind);
    this.form.controls.rangeKind.markAsDirty();
    this.endemicSuggestionsDismissed.set(false);
    this.activeEndemicSuggestion.set(0);
    this.refreshInvalidFieldCount();
  }

  canUseRangeSuggestions(): boolean {
    const role = this.currentAdminRole();
    return role === 'admin' || role === 'tester';
  }

  requestUseRangeSuggestion(suggestion: RangeSuggestion | null = this.rangeSuggestion()): void {
    if (!suggestion || !this.canUseRangeSuggestions()) return;
    const regionControl = this.form.controls.rangeRegion;
    const currentRegion = regionControl.value ?? '';
    const currentAreas = this.selectedRangeAreas();
    const nextRegion = suggestion.suggestedRangeRegion !== null
      ? this.rangeSuggestionText(suggestion.suggestedRangeRegion, suggestion.suggestedRangeKind)
      : currentRegion;
    const regionWouldReplace =
      !!currentRegion.trim() &&
      suggestion.suggestedRangeRegion !== null &&
      this.rangeSuggestionText(currentRegion, suggestion.suggestedRangeKind) !== nextRegion;
    const nextAreas = this.rangeSuggestionAreaIds(suggestion);
    const areasWouldReplace =
      currentAreas.length > 0 && !this.sameRangeAreas(currentAreas, nextAreas);
    const kindWasEntered =
      this.editing() ||
      this.form.controls.rangeKind.dirty ||
      !!currentRegion.trim() ||
      currentAreas.length > 0;
    const kindWouldReplace =
      this.rangeKind() !== suggestion.suggestedRangeKind && kindWasEntered;

    if (regionWouldReplace || areasWouldReplace || kindWouldReplace) {
      this.pendingRangeSuggestion.set(suggestion);
      this.rangeSuggestionConfirmOpen.set(true);
      return;
    }

    this.applyRangeSuggestion(suggestion);
  }

  confirmRangeSuggestion(): void {
    const suggestion = this.pendingRangeSuggestion();
    this.pendingRangeSuggestion.set(null);
    this.rangeSuggestionConfirmOpen.set(false);
    if (suggestion) this.applyRangeSuggestion(suggestion);
  }

  cancelRangeSuggestion(): void {
    this.pendingRangeSuggestion.set(null);
    this.rangeSuggestionConfirmOpen.set(false);
  }

  dismissRangeSuggestion(): void {
    this.pendingRangeSuggestion.set(null);
    this.rangeSuggestionConfirmOpen.set(false);
    this.rangeSuggestionDismissed.set(true);
  }

  rangeSuggestionSourceUrl(value: string | null): string | null {
    if (!value) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
    } catch {
      return null;
    }
  }

  rangeSuggestionSourceLabel(suggestion: RangeSuggestion): string {
    return suggestion.label.trim() || this.rangeSourceKindLabel(suggestion.sourceKind);
  }

  rangeSuggestionCountries(suggestion: RangeSuggestion): string[] {
    return this.rangeSuggestionShowAllCountries()
      ? suggestion.countries
      : suggestion.countries.slice(0, 12);
  }

  toggleRangeSuggestionCountries(): void {
    this.rangeSuggestionShowAllCountries.update((showAll) => !showAll);
  }

  rangeSuggestionAreaNames(suggestion: RangeSuggestion): string[] {
    return suggestion.areas.map((id) => this.rangeAreaName(id));
  }

  rangeSourcesTriedText(): string {
    return this.rangeSourcesTried()
      .map((source) => {
        const sourceNames: Record<RangeSuggestionSourceKey, string> = {
          iucn: 'IUCN Red List',
          mdd: 'MDD',
          fishbase_range: 'FishBase',
          sealifebase_range: 'SeaLifeBase',
          gbif: 'GBIF',
          worms: 'WoRMS',
          amphibiaweb: 'AmphibiaWeb',
        };
        const outcomeLabels: Record<RangeSourcesTried['outcome'], string> = {
          found: 'found',
          nothing: 'nothing',
          not_applicable: 'not applicable',
          skipped: 'skipped',
          unavailable: 'not available',
        };
        return `${sourceNames[source.source]} (${outcomeLabels[source.outcome]})`;
      })
      .join(', ');
  }

  private rangeSourceKindLabel(sourceKind: RangeSuggestion['sourceKind']): string {
    return {
      dataset: 'Dataset',
      iucn: 'IUCN Red List',
      gbif: 'GBIF',
    }[sourceKind];
  }

  private applyRangeSuggestion(suggestion: RangeSuggestion): void {
    const rangeKind = suggestion.suggestedRangeKind;
    const regionControl = this.form.controls.rangeRegion;
    const previousRegion = regionControl.value ?? '';
    const rangeAreas = this.rangeSuggestionAreaIds(suggestion);
    const rangeRegion =
      suggestion.suggestedRangeRegion === null
        ? previousRegion
        : this.rangeSuggestionText(suggestion.suggestedRangeRegion, rangeKind);

    if (this.rangeKind() !== rangeKind) this.selectRangeKind(rangeKind);
    if (rangeRegion !== previousRegion) {
      regionControl.setValue(rangeRegion);
      regionControl.markAsDirty();
      this.endemicSuggestionsDismissed.set(false);
    }
    if (!this.sameRangeAreas(this.selectedRangeAreas(), rangeAreas)) {
      this.selectedRangeAreas.set(rangeAreas);
      this.rangeAreasChanged.set(true);
      this.form.markAsDirty();
    }

    this.appliedRangeSuggestion = {
      suggestion,
      rangeKind,
      rangeRegion: this.rangeSuggestionText(rangeRegion, rangeKind) || null,
      rangeAreas: [...rangeAreas].sort(),
    };
    this.rangeSuggestionNeedsManualRegion.set(suggestion.suggestedRangeRegion === null);
    this.rangeSuggestionMessage.set('Suggestion used. Edit the range if you like.');
    this.refreshInvalidFieldCount();
    if (suggestion.suggestedRangeRegion === null) this.focusControlAfterRender('rangeRegion');
  }

  private rangeSuggestionText(value: string, kind: RangeKind): string {
    if (kind === 'endemicTo') return normalizeEndemicRange(value) ?? this.text(value) ?? '';
    return this.text(value) ?? '';
  }

  private rangeSuggestionAreaIds(suggestion: RangeSuggestion): string[] {
    const areas = this.formOptions()?.rangeAreas ?? [];
    const available = new Set(areas.map((area) => area.id));
    const worldwideId = areas.find((area) => area.kind === 'worldwide')?.id;
    const selected = [...new Set(suggestion.areas.filter((id) => available.has(id)))];
    if (worldwideId && selected.includes(worldwideId)) return [worldwideId];
    return selected.slice(0, this.rangeAreaLimit());
  }

  private sameRangeAreas(left: string[], right: string[]): boolean {
    const sortedLeft = [...left].sort();
    const sortedRight = [...right].sort();
    return sortedLeft.length === sortedRight.length &&
      sortedLeft.every((id, index) => id === sortedRight[index]);
  }

  private factSourcesForSave(animal: NewAnimal): AnimalFactSource[] | undefined {
    const applied = this.appliedRangeSuggestion;
    if (
      !applied ||
      animal.rangeKind !== applied.rangeKind ||
      (animal.rangeRegion?.trim() ?? '') !== (applied.rangeRegion?.trim() ?? '') ||
      !this.sameRangeAreas(this.selectedRangeAreas(), applied.rangeAreas) ||
      (!animal.rangeRegion?.trim() && this.selectedRangeAreas().length === 0)
    ) {
      return undefined;
    }

    const { suggestion } = applied;
    if (suggestion.sourceKind === 'dataset' && !suggestion.datasetKey) return undefined;
    const rangeSource: AnimalFactSource = {
      fact: 'range',
      sourceKind: suggestion.sourceKind,
      label: suggestion.label,
      sourceUrl: suggestion.sourceUrl,
      detail: suggestion.detail,
      ...(suggestion.sourceKind === 'dataset' ? { datasetKey: suggestion.datasetKey } : {}),
    };
    const sources = this.editing()
      ? this.existingFactSources.filter((source) => this.measurementHasValue(animal, source.fact))
      : [];
    sources.push(rangeSource);
    return sources;
  }

  private measurementHasValue(animal: NewAnimal, fact: AnimalFactSource['fact']): boolean {
    const values: Partial<Record<AnimalFactSource['fact'], [number | null, number | null]>> = {
      length: [animal.lengthMmMin, animal.lengthMmMax],
      height: [animal.heightMmMin, animal.heightMmMax],
      weight: [animal.weightGramsMin, animal.weightGramsMax],
      lifespan: [animal.lifespanMonthsMin, animal.lifespanMonthsMax],
      wingspan: [animal.wingspanMmMin, animal.wingspanMmMax],
      leg_span: [animal.legSpanMmMin, animal.legSpanMmMax],
    };
    return values[fact]?.some((value) => value !== null) ?? false;
  }

  onRangeKindKeydown(event: KeyboardEvent): void {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const kind = this.rangeKind() === 'foundIn' ? 'endemicTo' : 'foundIn';
    this.selectRangeKind(kind);
    (event.currentTarget as HTMLElement)
      .querySelector<HTMLButtonElement>(`[data-range-kind="${kind}"]`)
      ?.focus();
  }

  isEndemicAutocomplete(): boolean {
    return this.isAdmin() && this.rangeKind() === 'endemicTo' && this.endemicPlacesLoaded();
  }

  rangeRegionMaxLength(): number {
    return this.rangeKind() === 'endemicTo' ? 120 : 255;
  }

  rangeRegionDescribedBy(): string | null {
    const descriptions: string[] = [];
    if (this.rangeKind() === 'endemicTo') descriptions.push('range-region-hint');
    if (this.isFieldInvalid('rangeRegion')) descriptions.push('range-region-error');
    return descriptions.length > 0 ? descriptions.join(' ') : null;
  }

  rangeRegionErrorMessage(): string {
    const control = this.form.controls.rangeRegion;
    const serverError = control.getError('server');
    if (typeof serverError === 'string') return serverError;
    if (control.hasError('required') && this.rangeKind() === 'endemicTo') {
      return 'Range / region is required when the range kind is endemic to.';
    }
    if (control.hasError('required')) return 'Range / region is required.';
    if (control.hasError('maxlength') && this.rangeKind() === 'endemicTo') {
      return 'An endemic range must be 120 characters or fewer; write just the place.';
    }
    return 'Range / region must be 255 characters or fewer.';
  }

  onRangeRegionInput(): void {
    this.endemicSuggestionsDismissed.set(false);
    this.activeEndemicSuggestion.set(0);
  }

  onRangeRegionBlur(): void {
    if (this.rangeKind() === 'endemicTo') {
      const normalized = normalizeEndemicRange(this.form.controls.rangeRegion.value);
      this.form.controls.rangeRegion.setValue(normalized ?? '');
    }
    this.endemicSuggestionsDismissed.set(true);
  }

  onRangeRegionKeydown(event: KeyboardEvent): void {
    const suggestions = this.endemicPlaceSuggestions();
    if (suggestions.length > 0 && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const current = Math.min(this.activeEndemicSuggestion(), suggestions.length - 1);
      this.activeEndemicSuggestion.set(
        event.key === 'ArrowDown'
          ? (current + 1) % suggestions.length
          : (current - 1 + suggestions.length) % suggestions.length,
      );
      return;
    }
    if (event.key === 'Enter' && suggestions.length > 0) {
      event.preventDefault();
      this.selectEndemicPlace(
        suggestions[Math.min(this.activeEndemicSuggestion(), suggestions.length - 1)],
      );
      return;
    }
    if (event.key === 'Escape' && suggestions.length > 0) {
      event.preventDefault();
      this.endemicSuggestionsDismissed.set(true);
      return;
    }
    if (event.key === 'Enter') this.blockNewline(event);
  }

  selectEndemicPlace(place: string): void {
    this.form.controls.rangeRegion.setValue(normalizeEndemicRange(place) ?? place);
    this.form.controls.rangeRegion.markAsDirty();
    this.endemicSuggestionsDismissed.set(true);
  }

  isHabitatTypeSelected(type: string): boolean {
    return this.form.controls.habitatTypes.value.includes(type);
  }

  toggleHabitatType(type: string): void {
    const selected = this.form.controls.habitatTypes.value;
    if (selected.includes(type)) {
      this.form.controls.habitatTypes.setValue(selected.filter((item) => item !== type));
    } else if (selected.length < this.maxHabitatTypes()) {
      this.form.controls.habitatTypes.setValue([...selected, type]);
    }
  }

  isAdmin(): boolean {
    return this.currentAdminRole() === 'admin';
  }

  canUseCommonsPhotoPicker(): boolean {
    const role = this.currentAdminRole();
    return role === 'admin' || role === 'tester';
  }

  canSearchCommonsPhotos(): boolean {
    return (this.form.controls.scientificName.value ?? '').trim().length >= 3;
  }

  pickerAnimalId(): number | null {
    return this.id() ? Number(this.id()) : null;
  }

  toggleCommonsPhotoPicker(): void {
    this.commonsPhotoPickerStatus.set('');
    this.commonsPhotoPickerOpen.update((open) => !open);
  }

  closeCommonsPhotoPicker(): void {
    this.commonsPhotoPickerOpen.set(false);
    afterNextRender(
      () => {
        const toggle = this.elementRef.nativeElement.querySelector(
          '.commons-photo-picker-toggle',
        ) as HTMLButtonElement | null;
        toggle?.focus();
      },
      { injector: this.injector },
    );
  }

  isGameRangeRequired(): boolean {
    return this.isAdmin() && !this.editing();
  }

  rangeAreaLimit(): number {
    return this.formOptions()?.maxRangeAreas ?? 0;
  }

  rangeAreaGroups(): { label: string; areas: FormRangeArea[] }[] {
    const areas = this.formOptions()?.rangeAreas ?? [];
    return [
      {
        label: 'Continents',
        areas: areas.filter((area) => area.kind === 'continent' || area.id === 'southeast asia'),
      },
      {
        label: 'Oceania regions',
        areas: areas.filter((area) => area.kind === 'region' && area.id !== 'southeast asia'),
      },
      { label: 'Oceans', areas: areas.filter((area) => area.kind === 'ocean') },
      { label: 'Worldwide', areas: areas.filter((area) => area.kind === 'worldwide') },
    ].filter((group) => group.areas.length > 0);
  }

  rangeAreaName(id: string): string {
    if (id === 'oceania') return 'Oceania (legacy)';
    return this.formOptions()?.rangeAreas.find((area) => area.id === id)?.name ?? id;
  }

  isRangeAreaSelected(id: string): boolean {
    return this.selectedRangeAreas().includes(id);
  }

  isRangeAreaDisabled(id: string): boolean {
    const worldwideId = this.formOptions()?.rangeAreas.find(
      (area) => area.kind === 'worldwide',
    )?.id;
    if (id !== worldwideId && this.selectedRangeAreas().includes(worldwideId ?? '')) return true;
    return (
      id !== worldwideId &&
      this.selectedRangeAreas().length >= this.rangeAreaLimit() &&
      !this.isRangeAreaSelected(id)
    );
  }

  rangeAreasRequiredError(): boolean {
    return (
      this.submitAttempted() && this.isGameRangeRequired() && this.selectedRangeAreas().length === 0
    );
  }

  toggleRangeArea(id: string): void {
    const selected = this.selectedRangeAreas();
    if (selected.includes(id)) {
      this.selectedRangeAreas.set(selected.filter((area) => area !== id));
      this.rangeAreasChanged.set(true);
      this.form.markAsDirty();
      this.refreshInvalidFieldCount();
      return;
    }
    const worldwideId = this.formOptions()?.rangeAreas.find(
      (area) => area.kind === 'worldwide',
    )?.id;
    if (this.isRangeAreaDisabled(id) && !selected.includes(worldwideId ?? '')) {
      return;
    }
    this.selectedRangeAreas.set(
      id === worldwideId ? [id] : [...selected.filter((area) => area !== worldwideId), id],
    );
    this.rangeAreasChanged.set(true);
    this.form.markAsDirty();
    this.refreshInvalidFieldCount();
  }

  removeRangeArea(id: string): void {
    this.selectedRangeAreas.update((areas) => areas.filter((area) => area !== id));
    this.rangeAreasChanged.set(true);
    this.form.markAsDirty();
    this.refreshInvalidFieldCount();
  }

  addMeasurement(kind: MeasurementKind): void {
    if (!this.addableFacts().includes(kind)) return;
    this.insertMeasurementRow(kind);
    this.addFactMenuOpen.set(false);
  }

  removeMeasurement(kind: MeasurementKind): void {
    this.setMeasurementUnknown(kind, false);
    const fields = MEASUREMENTS[kind];
    this.form.get(fields.min)?.setValue(null);
    this.form.get(fields.max)?.setValue(null);
    this.measurementRows.update((rows) => rows.filter((item) => item !== kind));
    this.form.markAsDirty();
  }

  setMeasurementUnknown(kind: MeasurementKind, unknown: boolean): void {
    const fields = MEASUREMENTS[kind];
    const minimum = this.form.get(fields.min);
    const maximum = this.form.get(fields.max);
    if (unknown) {
      this.unknownFacts.update((facts) => new Set(facts).add(kind));
      minimum?.setValue(null, { emitEvent: false });
      maximum?.setValue(null, { emitEvent: false });
      minimum?.disable();
      maximum?.disable();
    } else {
      this.unknownFacts.update((facts) => {
        const next = new Set(facts);
        next.delete(kind);
        return next;
      });
      minimum?.enable();
      maximum?.enable();
    }
  }

  isUnknownFact(kind: MeasurementKind): boolean {
    return this.unknownFacts().has(kind);
  }

  isEmptyMeasurement(kind: MeasurementKind): boolean {
    const fields = MEASUREMENTS[kind];
    const minimum = this.form.get(fields.min)?.value;
    const maximum = this.form.get(fields.max)?.value;
    return (
      DEFAULT_MEASUREMENT_ROWS.includes(kind) &&
      (minimum === null || minimum === '') &&
      (maximum === null || maximum === '') &&
      !this.isUnknownFact(kind)
    );
  }

  private insertMeasurementRow(kind: MeasurementKind): void {
    this.measurementRows.update((rows) => {
      if (rows.includes(kind)) return rows;
      return [...rows, kind].sort(
        (left, right) =>
          this.measurementFormOrder.indexOf(left) - this.measurementFormOrder.indexOf(right),
      );
    });
  }

  measurementFields(kind: MeasurementKind): { min: string; max: string; unit: string } {
    return MEASUREMENTS[kind];
  }

  measurementLabel(kind: MeasurementKind): string {
    return kind === 'height'
      ? heightMeasurementLabel(this.form.controls.taxonomicClass.value)
      : this.measurementLabels[kind];
  }

  measurementUnitOptions(kind: MeasurementKind): MeasurementUnit[] {
    if (kind === 'weight') return ['g', 'kg'];
    if (kind === 'lifespan') return ['month', 'year'];
    return ['mm', 'cm', 'm'];
  }

  measurementUnitControlOptions(kind: MeasurementKind) {
    return this.measurementUnitOptions(kind).map((value) => ({
      value,
      label: this.measurementUnitLabel(value),
    }));
  }

  measurementUnitLabel(unit: MeasurementUnit): string {
    if (unit === 'month') return 'months';
    if (unit === 'year') return 'years';
    return unit;
  }

  measurementControl(name: string): FormControl {
    return this.form.get(name) as FormControl;
  }

  setMeasurementInput(event: Event, field: string): void {
    const input = event.target as HTMLInputElement;
    const normalized = input.value.replace(',', '.');
    if (!/^\d*\.?\d*$/.test(normalized)) {
      const previous = this.form.get(field)?.value;
      input.value = previous === null || previous === undefined ? '' : String(previous);
      return;
    }
    const kind = this.measurementKinds.find(
      (item) => MEASUREMENTS[item].min === field || MEASUREMENTS[item].max === field,
    );
    if (kind && this.isUnknownFact(kind)) this.setMeasurementUnknown(kind, false);
    input.value = normalized;
    this.form.get(field)?.setValue(normalized === '' ? null : (normalized as never));
  }

  normalizeMeasurementInput(field: string): void {
    const control = this.form.get(field);
    const value = control?.value;
    if (value === null || value === undefined || value === '') return;
    const number = Number(value);
    if (Number.isFinite(number)) control?.setValue(number as never);
  }

  setTaxonIdInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!/^\d*$/.test(input.value)) {
      input.value = String(this.form.controls.iucnTaxonId.value ?? '');
      return;
    }
    this.form.controls.iucnTaxonId.setValue(input.value ? Number(input.value) : null);
  }

  private foldSearch(value: string): string {
    return value
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  private currentAdminRole(): string {
    try {
      return this.injector.get(AdminKeyService).role();
    } catch {
      return 'none';
    }
  }

  private updateRangeRegionValidators(kind: RangeKind = this.rangeKind()): void {
    const control = this.form.controls.rangeRegion;
    control.setValidators([
      Validators.required,
      Validators.maxLength(kind === 'endemicTo' ? 120 : 255),
    ]);
    control.updateValueAndValidity({ emitEvent: false });
  }

  private normalizeRangeRegion(): void {
    if (this.rangeKind() !== 'endemicTo') return;
    const control = this.form.controls.rangeRegion;
    const normalized = normalizeEndemicRange(control.value);
    if (control.value !== (normalized ?? '')) control.setValue(normalized ?? '');
  }

  isFieldInvalid(key: string): boolean {
    const control = this.form.get(key);
    return !!control && control.invalid && (control.touched || this.submitAttempted());
  }

  clearScientificNameConflict(): void {
    const message = this.scientificNameConflict();
    if (!message) return;
    this.scientificNameConflict.set('');
    if (this.error() === message) this.error.set('');
  }

  selectedCommonsPhotoCount(): number {
    return this.commonsPhotoPicker()?.selectedCount() ?? 0;
  }

  addSelectedCommonsPhotos(): void {
    this.commonsPhotoPicker()?.addSelected();
  }

  showFirstInvalidField(): void {
    this.focusFirstInvalidControl();
  }

  iucnStatusErrorMessage(): string {
    const serverError = this.form.controls.iucnStatus.getError('server');
    return typeof serverError === 'string' ? serverError : 'IUCN status is required.';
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
    this.formOptionsService
      .get()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (options) => {
          this.formOptions.set(options);
          this.formOptionsLoading.set(false);
          if (options) {
            this.form.controls.habitatTypes.setValidators([
              Validators.required,
              Validators.maxLength(options.maxHabitatTypes),
            ]);
            this.form.controls.habitatTypes.updateValueAndValidity();
          } else if (this.formOptionsService.isConfigured) {
            this.formOptionsError.set(true);
          }
        },
        error: () => {
          this.formOptionsError.set(true);
          this.formOptionsLoading.set(false);
        },
      });
    this.form.controls.rangeKind.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((kind) => this.updateRangeRegionValidators(kind as RangeKind));
    this.form.controls.scientificName.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.clearScientificNameConflict());
    this.updateRangeRegionValidators();
    if (this.isAdmin()) {
      this.formOptionsService
        .getEndemicPlaces()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (places) => {
            this.endemicPlaces.set(places);
            this.endemicPlacesLoaded.set(true);
          },
          error: () => {
            this.endemicPlaces.set([]);
            this.endemicPlacesLoaded.set(false);
          },
        });
    }
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.refreshInvalidFieldCount();
      if (this.review()) this.review.set(null);
      for (const kind of this.measurementKinds) {
        const fields = MEASUREMENTS[kind];
        const minimum = this.form.get(fields.min)?.value;
        const maximum = this.form.get(fields.max)?.value;
        const hasValue =
          (minimum !== null && minimum !== '') || (maximum !== null && maximum !== '');
        if (hasValue && !this.measurementRows().includes(kind)) {
          this.insertMeasurementRow(kind);
        }
        if (hasValue && this.isUnknownFact(kind)) {
          this.unknownFacts.update((facts) => {
            const next = new Set(facts);
            next.delete(kind);
            return next;
          });
          this.form.get(fields.min)?.enable({ emitEvent: false });
          this.form.get(fields.max)?.enable({ emitEvent: false });
        }
      }
    });
    this.animalService.getAll().subscribe({
      next: (animals) => this.existingAnimals.set(animals),
    });
    effect(() => {
      const id = this.id();
      untracked(() => {
        if (id) {
          this.measurementRows.set([]);
          this.loadAnimal(Number(id));
        } else {
          this.measurementRows.set([...DEFAULT_MEASUREMENT_ROWS]);
        }
      });
    });
  }

  submit(): void {
    this.normalizeRangeRegion();
    this.submitAttempted.set(true);
    this.refreshInvalidFieldCount();
    if (
      this.formOptionsLoading() ||
      this.formOptionsError() ||
      (this.formOptionsService.isConfigured && !this.formOptions())
    ) {
      this.error.set("Couldn't load the form lists. Reload the page.");
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.openCollapsedFormSections();
      this.focusFirstInvalidControl();
      return;
    }
    const duplicateIndex = this.duplicatePhotoPositions().keys().next().value;
    if (duplicateIndex !== undefined) {
      this.openCollapsedFormSections();
      this.focusImageUrl(duplicateIndex);
      return;
    }
    if (this.rangeAreasRequiredError()) {
      this.openCollapsedFormSections();
      this.focusRangeAreas();
      return;
    }
    const missingFocus = this.imageRows.controls.find(
      (row) => this.isNewPhoto(row as FormGroup) && !this.hasFocusPoint(row as FormGroup),
    ) as FormGroup | undefined;
    if (missingFocus) {
      this.photoFocusErrors.set(new Set([...this.photoFocusErrors(), missingFocus]));
      this.openCollapsedFormSections();
      this.focusPhotoPreview(missingFocus);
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
    this.cancelImports.next();
    this.importing.set(false);
    this.drafting.set(false);
    const v = this.form.getRawValue();
    const animal: NewAnimal = {
      commonName: (v.commonName ?? '').trim(),
      scientificName: this.text(v.scientificName),
      family: this.text(v.family),
      taxonomicClass: this.text(v.taxonomicClass),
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
      habitatTypes: [...(v.habitatTypes ?? [])],
      unknownFacts: this.measurementKinds.filter((kind) => this.unknownFacts().has(kind)),
      rangeRegion:
        v.rangeKind === 'endemicTo'
          ? normalizeEndemicRange(v.rangeRegion)
          : this.text(v.rangeRegion),
      rangeKind: (v.rangeKind ?? 'foundIn') as RangeKind,
      profile: v.profile?.trim() ? v.profile : null,
      sourceUrl: this.text(v.sourceUrl),
      images: this.collectImages(),
      ...(this.isAdmin()
        ? {
            dangerLevel: this.text(v.dangerLevel) as DangerLevel | null,
            activityPattern: this.text(v.activityPattern) as ActivityPattern | null,
            skittishness: this.text(v.skittishness) as Skittishness | null,
            handlingOk:
              v.handlingOk === 'true' ? true : v.handlingOk === 'false' ? false : null,
          }
        : {}),
      ...(this.isAdmin() || (this.canUseRangeSuggestions() && this.rangeAreasChanged())
        ? { rangeAreas: [...this.selectedRangeAreas()] }
        : {}),
    };
    const factSources = this.factSourcesForSave(animal);
    if (factSources) animal.factSources = factSources;

    this.saving.set(true);
    this.error.set('');
    this.scientificNameConflict.set('');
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
          const returnedAnimal =
            typeof createdId === 'number' && Number.isFinite(createdId) && createdId > 0
              ? result
              : null;
          const detailId = id ? Number(id) : createdId;
          const navigationState =
            returnedAnimal && returnedAnimal.id === detailId
              ? { state: { animal: returnedAnimal } }
              : {};
          this.router.navigate(
            id ? ['/animals', id] : returnedAnimal ? ['/animals', createdId] : ['/animals'],
            { replaceUrl: true, ...navigationState },
          );
        }
      },
      error: (err) => {
        const iucnStatusError = apiValidationMessage(err, 'iucnStatus');
        if (iucnStatusError) {
          const control = this.form.controls.iucnStatus;
          control.setErrors({ ...control.errors, server: iucnStatusError });
          control.markAsTouched();
        }
        const duplicateNameError = err instanceof HttpErrorResponse && err.status === 409;
        const message = duplicateNameError
          ? apiErrorMessage(err, 'An animal with this scientific name already exists.')
          : err instanceof HttpErrorResponse && err.status === 403
            ? 'You do not have permission to perform this action.'
            : apiErrorMessage(err, 'Could not save animal');
        if (duplicateNameError) this.scientificNameConflict.set(message);
        this.error.set(iucnStatusError ? '' : message);
        if (message.includes('Tap the photo to set its focus point.')) {
          const row = this.imageRows.controls.find((imageRow) =>
            this.isNewPhoto(imageRow as FormGroup),
          ) as FormGroup | undefined;
          if (row) {
            this.photoFocusErrors.set(new Set([...this.photoFocusErrors(), row]));
            this.focusPhotoPreview(row);
          }
        }
        this.saving.set(false);
      },
    });
  }

  addAnother(): void {
    this.cancelImports.next();
    this.collapsedFormSections.set(new Set());
    this.clearAiDraftDisplay();
    this.drafting.set(false);
    this.iucnStatusSourceHint.set(null);
    this.resetImageCreditState();
    if (this.imageRows.length === 0) this.imageRows.push(this.createImageRow());
    while (this.imageRows.length > 1) this.imageRows.removeAt(this.imageRows.length - 1);
    this.form.reset({
      commonName: '',
      scientificName: '',
      family: '',
      taxonomicClass: '',
      lengthMin: null,
      lengthMax: null,
      lengthUnit: 'cm',
      wingspanMin: null,
      wingspanMax: null,
      wingspanUnit: 'cm',
      legSpanMin: null,
      legSpanMax: null,
      legSpanUnit: 'cm',
      heightMin: null,
      heightMax: null,
      heightUnit: 'cm',
      weightMin: null,
      weightMax: null,
      weightUnit: 'kg',
      lifespanMin: null,
      lifespanMax: null,
      lifespanUnit: 'year',
      iucnStatus: '',
      iucnTaxonId: null,
      habitatTypes: [],
      rangeRegion: '',
      rangeKind: 'foundIn',
      dangerLevel: '',
      activityPattern: '',
      skittishness: '',
      handlingOk: '',
      profile: FUN_FACT_MARKER,
      sourceUrl: '',
      images: [
        {
          url: '',
          attribution: '',
          sourcePageUrl: '',
          licenseName: '',
          licenseUrl: '',
          focusX: null,
          focusY: null,
        },
      ],
    });
    this.enableMeasurementControls();
    this.measurementRows.set([...DEFAULT_MEASUREMENT_ROWS]);
    this.unknownFacts.set(new Set());
    this.selectedRangeAreas.set([]);
    this.rangeAreasChanged.set(false);
    this.submitAttempted.set(false);
    this.photoFocusErrors.set(new Set());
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
    this.wikiHabitatSuggested.set(false);
    this.rangeSuggestion.set(null);
    this.rangeSourcesTried.set([]);
    this.rangeSuggestionDismissed.set(false);
    this.rangeSuggestionShowAllCountries.set(false);
    this.rangeSuggestionMessage.set('');
    this.rangeSuggestionNeedsManualRegion.set(false);
    this.rangeSuggestionConfirmOpen.set(false);
    this.pendingRangeSuggestion.set(null);
    this.appliedRangeSuggestion = null;
    this.existingFactSources = [];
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
    return !!control && control.invalid && (control.touched || this.submitAttempted());
  }

  photoDuplicate(index: number): boolean {
    return this.duplicatePhotoPositions().has(index);
  }

  photoDuplicateMessage(index: number): string | null {
    return this.photoDuplicate(index) ? 'This photo is already added. Remove one of them.' : null;
  }

  imageSizeWarning(index: number): string | null {
    const width = this.imageLookupResult(index)?.width;
    return typeof width === 'number' && width < LOW_RESOLUTION_WIDTH
      ? `Only ${width} px wide`
      : null;
  }

  imageRowKey(row: FormGroup): number {
    let key = this.imageRowKeys.get(row);
    if (key === undefined) {
      key = ++this.nextImageRowKey;
      this.imageRowKeys.set(row, key);
    }
    return key;
  }

  imageCreditLookupPending(index: number): boolean {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    const url = row ? this.text(row.get('url')?.value) : null;
    return (
      !!row && !!url && this.pendingImageCreditLookups.get(row) === this.normalizeImageUrl(url)
    );
  }

  imageLookupResult(index: number): ImageCreditLookup | null {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    return row ? (this.lookupResults().get(row) ?? null) : null;
  }

  openPhotoRowLightbox(index: number, event: MouseEvent): void {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    const url = this.imageUrl(`images.${index}.url`);
    if (!row || !url || !this.canPreviewImage(`images.${index}.url`) || this.previewFailed(url)) {
      return;
    }

    const lookup = this.imageLookupResult(index);
    const credit = (
      field: 'attribution' | 'sourcePageUrl' | 'licenseName' | 'licenseUrl',
    ): string | null => this.text(row.get(field)?.value) ?? this.text(lookup?.[field]);
    this.formLightboxImage.set({
      id: index + 1,
      url: wikimediaEnlargedUrl(url, lookup?.width),
      caption: null,
      attribution: credit('attribution'),
      sourcePageUrl: credit('sourcePageUrl'),
      licenseName: credit('licenseName'),
      licenseUrl: credit('licenseUrl'),
      media: null,
    });
    this.openFormImageLightbox(event.currentTarget as HTMLElement);
  }

  openCommonsCandidateLightbox(candidate: CommonsPhotoCandidate, opener: HTMLElement): void {
    const url = candidate.url || candidate.thumbnailUrl;
    if (!url) return;
    this.formLightboxImage.set({
      id: 0,
      url,
      caption: null,
      attribution: candidate.attribution,
      sourcePageUrl: candidate.sourcePageUrl,
      licenseName: candidate.licenseName,
      licenseUrl: candidate.licenseUrl,
      media: null,
    });
    this.openFormImageLightbox(opener);
  }

  closeFormImageLightbox(): void {
    this.formImageLightbox()?.close();
  }

  private openFormImageLightbox(opener: HTMLElement): void {
    afterNextRender(() => this.formImageLightbox()?.openFrom(opener), {
      injector: this.injector,
    });
  }

  shouldShowPhotoMetadata(row: FormGroup): boolean {
    const url = this.text(row.get('url')?.value as string | null);
    return this.editing() && !!url && (!this.isNewPhoto(row) || this.lookupResults().has(row));
  }

  isNewPhoto(row: FormGroup): boolean {
    const url = this.text(row.get('url')?.value as string | null);
    return (
      !!url &&
      (!this.editing() ||
        this.isOpenverseReference(url) ||
        !this.loadedImageUrls.has(this.normalizeImageUrl(url)))
    );
  }

  hasFocusPoint(row: FormGroup): boolean {
    const x = row.get('focusX')?.value;
    const y = row.get('focusY')?.value;
    return (
      typeof x === 'number' &&
      typeof y === 'number' &&
      Number.isInteger(x) &&
      Number.isInteger(y) &&
      x >= 0 &&
      x <= 100 &&
      y >= 0 &&
      y <= 100
    );
  }

  imageFocusPairInvalid(row: FormGroup): boolean {
    const hasX = this.coordinateOrNull(row.get('focusX')?.value) !== null;
    const hasY = this.coordinateOrNull(row.get('focusY')?.value) !== null;
    return hasX !== hasY;
  }

  isImageControlInvalid(row: FormGroup, field: 'focusX' | 'focusY'): boolean {
    const control = row.get(field);
    return !!control && control.invalid && (control.touched || this.submitAttempted());
  }

  photoFocusError(index: number): boolean {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    return !!row && this.photoFocusErrors().has(row);
  }

  setPhotoFocus(index: number, event: MouseEvent): void {
    const frame = event.currentTarget as HTMLElement;
    const image = frame.querySelector('img.preview') as HTMLImageElement | null;
    if (!image?.naturalWidth || !image.naturalHeight) return;
    const bounds = image.getBoundingClientRect();
    const scale = Math.min(bounds.width / image.naturalWidth, bounds.height / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const left = bounds.left + (bounds.width - width) / 2;
    const top = bounds.top + (bounds.height - height) / 2;
    const x = Math.round(Math.min(100, Math.max(0, ((event.clientX - left) / width) * 100)));
    const y = Math.round(Math.min(100, Math.max(0, ((event.clientY - top) / height) * 100)));
    this.updatePhotoFocus(index, x, y);
  }

  movePhotoFocus(index: number, event: KeyboardEvent): void {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    if (!row || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const step = event.shiftKey ? 1 : 5;
    const x = Number(row.get('focusX')?.value ?? 50);
    const y = Number(row.get('focusY')?.value ?? 50);
    this.updatePhotoFocus(
      index,
      x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
      y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0),
    );
  }

  focusMarkerLeft(index: number): number {
    return this.focusMarkerCoordinate(index, 'x');
  }

  focusMarkerTop(index: number): number {
    return this.focusMarkerCoordinate(index, 'y');
  }

  resetPhotoFocus(index: number): void {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    if (!row || this.isNewPhoto(row)) return;
    row.patchValue({ focusX: null, focusY: null });
    this.clearPhotoFocusError(row);
  }

  onPhotoFocusBlur(index: number): void {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    if (row && this.isNewPhoto(row) && !this.hasFocusPoint(row)) {
      this.photoFocusErrors.set(new Set([...this.photoFocusErrors(), row]));
    }
    this.refreshInvalidFieldCount();
  }

  onPhotoFocusInput(index: number): void {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    if (row && !this.imageFocusPairInvalid(row)) this.clearPhotoFocusError(row);
  }

  hasOtherLicense(row: FormGroup): boolean {
    const name = this.text(row.get('licenseName')?.value as string | null);
    if (!name) return false;
    return !this.formOptions()?.licenses.some(
      (license) => this.foldSearch(license.name) === this.foldSearch(name),
    );
  }

  updatePhotoLicense(index: number, event: Event): void {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    if (!row) return;
    const selected = this.text((event.target as HTMLSelectElement).value);
    row.get('licenseName')?.setValue(selected ?? '');
    if (!selected) {
      row.get('licenseUrl')?.setValue('');
      return;
    }
    const license = this.formOptions()?.licenses.find(
      (option) => this.foldSearch(option.name) === this.foldSearch(selected),
    );
    if (license) row.get('licenseUrl')?.setValue(license.url ?? '');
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
    const normalizedUrl = this.normalizeImageUrl(url);
    const cached = this.lookupResults().get(row);
    if (cached && this.normalizeImageUrl(cached.url) === normalizedUrl) return;
    if (
      this.loadedImageUrls.has(normalizedUrl) &&
      IMAGE_CREDIT_FIELDS.every(
        (field) => this.text(row.get(field)?.value as string | null) !== null,
      )
    ) {
      return;
    }

    const role = this.currentAdminRole();
    if (role !== 'admin' && role !== 'tester') return;
    if (this.pendingImageCreditLookups.get(row) === normalizedUrl) return;

    this.setImageCreditLookupMessage(row, '');
    this.pendingImageCreditLookups.set(row, normalizedUrl);
    const finish = () => {
      if (this.pendingImageCreditLookups.get(row) === normalizedUrl) {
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
            this.normalizeImageUrl(this.text(row.get('url')?.value as string | null) ?? '') !==
              normalizedUrl
          ) {
            return;
          }

          const resolvedUrl = this.text(result.url);
          if (!resolvedUrl) return;

          const values: ImageCreditValues = {};
          for (const field of ['attribution', 'sourcePageUrl'] as const) {
            const control = row.get(field);
            const value = this.text(result[field]);
            if (control && !this.text(control.value as string | null) && value) {
              control.setValue(value);
              values[field] = value;
            }
          }
          const licenseName = this.text(result.licenseName);
          const licenseUrl = this.text(result.licenseUrl);
          if (licenseName || licenseUrl) {
            row.patchValue({ licenseName: licenseName ?? '', licenseUrl: licenseUrl ?? '' });
            if (licenseName) values.licenseName = licenseName;
            if (licenseUrl) values.licenseUrl = licenseUrl;
          }

          this.imageCreditLookups.set(row, { resolvedUrl, values });
          this.lookupResults.update((results) => new Map(results).set(row, result));
          if (resolvedUrl !== url) row.get('url')?.setValue(resolvedUrl);
        },
        error: (error) => {
          finish();
          if (
            this.imageRows.controls.includes(row) &&
            this.normalizeImageUrl(this.text(row.get('url')?.value as string | null) ?? '') ===
              normalizedUrl
          ) {
            this.setImageCreditLookupMessage(row, this.imageCreditLookupErrorMessage(error));
          }
        },
        complete: finish,
      });
  }

  fillIn(): void {
    if (!this.isAdmin()) {
      this.importFromWikipedia();
      return;
    }
    if (this.importing() || this.drafting()) return;
    this.importFromWikipedia();
    this.requestDraft('fill-in');
  }

  canRequestDraft(): boolean {
    const request = this.currentDraftRequest();
    return !!(request.name || request.commonName || request.scientificName);
  }

  requestDraft(origin: AiDraftOrigin): void {
    if ((origin !== 'fill-in' && origin !== 'redraft') || !this.isAdmin() || this.drafting()) {
      return;
    }
    this.clearAiDraftDisplay();
    const request = this.currentDraftRequest();
    if (!request.name && !request.commonName && !request.scientificName) {
      this.draftError.set('Enter an animal name first.');
      return;
    }

    this.drafting.set(true);
    this.animalService
      .draftTexts(request)
      .pipe(takeUntil(this.cancelImports), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (draft) => this.receiveDraft(draft),
        error: (error) => {
          this.draftError.set(this.aiDraftErrorMessage(error));
          this.drafting.set(false);
        },
        complete: () => this.drafting.set(false),
      });
  }

  safeDraftSources(): SafeAiDraftSource[] {
    return this.draftSources().flatMap((source) => {
      try {
        const url = new URL(source.url);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return [];
        return [{ ...source, url: url.href, host: url.host }];
      } catch {
        return [];
      }
    });
  }

  acceptDraftReplacement(): void {
    const draft = this.pendingDraft();
    if (!draft) return;
    this.pendingDraft.set(null);
    this.applyDraft(draft);
  }

  keepExistingDraftText(): void {
    if (!this.pendingDraft()) return;
    this.pendingDraft.set(null);
    this.clearAiDraftDisplay();
    this.draftHint.set('Kept your text.');
  }

  useDraftName(field: AiDraftNameField): void {
    const suggestion = this.draftNameSuggestions().find((item) => item.field === field);
    const control = this.form.controls[field];
    if (!suggestion || !control) return;
    control.setValue(suggestion.value);
    control.markAsDirty();
    this.draftNameSuggestions.update((suggestions) =>
      suggestions.filter((item) => item.field !== field),
    );
  }

  draftNameSuggestionLabel(field: AiDraftNameField): string {
    return field === 'commonName' ? 'Suggested common name:' : 'Suggested scientific name:';
  }

  private currentDraftRequest() {
    return buildAiTextDraftRequest(this.wikiUrl(), {
      commonName: this.form.controls.commonName.value,
      scientificName: this.form.controls.scientificName.value,
      taxonomicClass: this.form.controls.taxonomicClass.value,
    });
  }

  private clearAiDraftDisplay(): void {
    this.draftApplied.set(false);
    this.draftHint.set('');
    this.draftError.set('');
    this.draftWarnings.set([]);
    this.draftSources.set([]);
    this.draftNameSuggestions.set([]);
    this.pendingDraft.set(null);
  }

  private receiveDraft(draft: AiTextDraft): void {
    if (draft.noGoodSources || (draft.profile === null && draft.funFact === null)) {
      this.draftHint.set(
        draft.message ??
          "Couldn't find good scientific sources for this animal, so no draft was written.",
      );
      return;
    }
    const profileParts = splitProfile(this.form.controls.profile.value);
    if (profileParts.text || profileParts.funFact) {
      this.pendingDraft.set(draft);
      this.focusAiDraftConfirmation();
      return;
    }
    this.applyDraft(draft);
  }

  private applyDraft(draft: AiTextDraft): void {
    const profile = composeProfile(draft.profile, draft.funFact);
    this.form.controls.profile.setValue(profile);
    this.form.controls.profile.markAsDirty();
    this.applyDraftGameFacts(draft);
    this.applyDraftName('commonName', draft.commonName);
    this.applyDraftName('scientificName', draft.scientificName);
    this.draftWarnings.set(draft.warnings ?? []);
    this.draftSources.set(draft.sources ?? []);
    this.draftHint.set('');
    this.draftError.set('');
    this.draftApplied.set(true);
  }

  private applyDraftGameFacts(draft: AiTextDraft): void {
    this.applyDraftGameFact('dangerLevel', draft.dangerLevel);
    this.applyDraftGameFact('activityPattern', draft.activityPattern);
    this.applyDraftGameFact('skittishness', draft.skittishness);
    this.applyDraftGameFact('handlingOk', draft.handlingOk === null ? null : String(draft.handlingOk));
  }

  private applyDraftGameFact(
    field: 'dangerLevel' | 'activityPattern' | 'skittishness' | 'handlingOk',
    suggestion: string | null,
  ): void {
    const control = this.form.controls[field];
    if (suggestion === null || (control.value ?? '').trim()) return;
    control.setValue(suggestion);
    control.markAsDirty();
  }

  private applyDraftName(field: AiDraftNameField, suggestion: string | null): void {
    const value = suggestion?.trim();
    if (!value) return;
    const control = this.form.controls[field];
    const currentValue = (control.value ?? '').trim();
    if (!currentValue) {
      control.setValue(value);
      control.markAsDirty();
      return;
    }
    if (normalizeDraftName(currentValue) === normalizeDraftName(value)) return;
    this.draftNameSuggestions.update((suggestions) => [
      ...suggestions.filter((item) => item.field !== field),
      { field, value },
    ]);
  }

  private aiDraftErrorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) return "Couldn't reach the server. Try again.";
    if (error.status === 403) return 'The AI draft needs the admin key.';
    if (error.status === 0) return "Couldn't reach the server. Try again.";
    if (
      [400, 429, 502, 503, 504].includes(error.status) &&
      typeof error.error === 'string' &&
      error.error
    ) {
      return error.error;
    }
    return 'The AI draft failed. Try again.';
  }

  private focusAiDraftConfirmation(): void {
    afterNextRender(
      () => {
        const panel = this.elementRef.nativeElement.querySelector(
          '.ai-draft-confirmation',
        ) as HTMLElement | null;
        panel?.scrollIntoView?.({ block: 'center' });
        panel?.focus();
      },
      { injector: this.injector },
    );
  }

  importFromWikipedia(): void {
    const url = this.wikiUrl().trim();
    if (!url) return;
    this.importing.set(true);
    this.importMessage.set('');
    this.importError.set('');
    this.importWarnings.set([]);
    this.wikiHabitatSuggested.set(false);
    this.rangeSuggestion.set(null);
    this.rangeSourcesTried.set([]);
    this.rangeSuggestionDismissed.set(false);
    this.rangeSuggestionShowAllCountries.set(false);
    this.rangeSuggestionMessage.set('');
    this.rangeSuggestionNeedsManualRegion.set(false);
    this.pendingRangeSuggestion.set(null);
    this.rangeSuggestionConfirmOpen.set(false);
    this.appliedRangeSuggestion = null;
    this.animalService
      .importFromWikipedia(url)
      .pipe(takeUntil(this.cancelImports), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          const filled = this.applyImport(data);
          this.rangeSuggestion.set(data.rangeSuggestion ?? null);
          this.rangeSourcesTried.set(data.rangeSourcesTried ?? []);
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
          const detail =
            err instanceof HttpErrorResponse && typeof err.error?.detail === 'string'
              ? err.error.detail
              : '';
          this.importError.set(
            isRateLimited(err)
              ? this.rateLimitText(err)
              : typeof err.error === 'string' && err.error
                ? err.error
                : detail
                  ? detail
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
      ...(!this.isAdmin() && !this.editing() ? (['profile'] as const) : []),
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
    filled += this.applyHabitatTypeSuggestions(data.suggestedHabitatTypes ?? []);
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

  private applyHabitatTypeSuggestions(suggestedTypes: readonly string[]): number {
    this.wikiHabitatSuggested.set(suggestedTypes.length > 0);
    const allowed = new Set<string>(HABITAT_TYPES);
    const current = this.form.controls.habitatTypes.value;
    const selected = [...current];
    const max = this.maxHabitatTypes() || MAX_HABITAT_TYPES;
    for (const type of suggestedTypes) {
      if (!allowed.has(type) || selected.includes(type) || selected.length >= max) continue;
      selected.push(type);
    }
    const added = selected.length - current.length;
    if (added > 0) this.form.controls.habitatTypes.setValue(selected);
    return added > 0 ? 1 : 0;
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
    if (min === null && max === null) {
      const currentMin = this.form.get(config.min)?.value;
      const currentMax = this.form.get(config.max)?.value;
      if (
        (currentMin === null || currentMin === '') &&
        (currentMax === null || currentMax === '') &&
        !this.isUnknownFact(kind) &&
        (this.editing() || !DEFAULT_MEASUREMENT_ROWS.includes(kind))
      ) {
        this.measurementRows.update((rows) => rows.filter((item) => item !== kind));
      }
      return 0;
    }

    if (!this.measurementRows().includes(kind)) {
      this.insertMeasurementRow(kind);
    }
    if (this.isUnknownFact(kind)) this.setMeasurementUnknown(kind, false);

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
    if ((min !== null || max !== null) && !this.measurementRows().includes(kind)) {
      this.insertMeasurementRow(kind);
    }
    const unit = chooseDisplayUnit(kind, min, max);
    this.form.get(config.unit)?.setValue(unit);
    this.activeUnits[kind] = unit;
    this.form.get(config.min)?.setValue(roundInputValue(fromCanonical(min, kind, unit), unit));
    this.form.get(config.max)?.setValue(roundInputValue(fromCanonical(max, kind, unit), unit));
  }

  private enableMeasurementControls(): void {
    for (const kind of this.measurementKinds) {
      const fields = MEASUREMENTS[kind];
      this.form.get(fields.min)?.enable({ emitEvent: false });
      this.form.get(fields.max)?.enable({ emitEvent: false });
    }
  }

  private canonical(
    value: number | string | null,
    kind: MeasurementKind,
    unit: MeasurementUnit,
  ): number | null {
    return value === null ? null : toCanonical(Number(value), kind, unit);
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
      habitatTypes: [...(value.habitatTypes ?? [])],
      rangeRegion: this.text(value.rangeRegion),
      rangeKind: value.rangeKind as PlausibilityInput['rangeKind'],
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
          `[data-control-name="${controlName}"], [formControlName="${controlName}"]`,
        ) as HTMLElement | null;
        control?.scrollIntoView?.({ block: 'center' });
        control?.focus();
        if (control instanceof HTMLInputElement) control.select();
      },
      { injector: this.injector },
    );
  }

  private updatePhotoFocus(index: number, x: number, y: number): void {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    if (!row) return;
    row.patchValue({
      focusX: Math.round(Math.min(100, Math.max(0, x))),
      focusY: Math.round(Math.min(100, Math.max(0, y))),
    });
    row.markAsDirty();
    this.form.markAsDirty();
    this.clearPhotoFocusError(row);
  }

  private focusMarkerCoordinate(index: number, axis: 'x' | 'y'): number {
    const row = this.imageRows.at(index) as FormGroup | undefined;
    if (!row || !this.hasFocusPoint(row)) return 50;
    const frame = this.elementRef.nativeElement.querySelector(
      `.image-row[data-image-index="${index}"] .preview-frame`,
    ) as HTMLElement | null;
    const image = frame?.querySelector('img.preview') as HTMLImageElement | null;
    if (!frame || !image?.naturalWidth || !image.naturalHeight) {
      return Number(row.get(axis === 'x' ? 'focusX' : 'focusY')?.value ?? 50);
    }
    const frameBounds = frame.getBoundingClientRect();
    const imageBounds = image.getBoundingClientRect();
    if (frameBounds.width === 0 || frameBounds.height === 0) return 50;
    const scale = Math.min(
      imageBounds.width / image.naturalWidth,
      imageBounds.height / image.naturalHeight,
    );
    const renderedWidth = image.naturalWidth * scale;
    const renderedHeight = image.naturalHeight * scale;
    const focusX = Number(row.get('focusX')?.value ?? 50);
    const focusY = Number(row.get('focusY')?.value ?? 50);
    const coordinate =
      axis === 'x'
        ? imageBounds.left -
          frameBounds.left +
          (imageBounds.width - renderedWidth) / 2 +
          renderedWidth * (focusX / 100)
        : imageBounds.top -
          frameBounds.top +
          (imageBounds.height - renderedHeight) / 2 +
          renderedHeight * (focusY / 100);
    return (coordinate / (axis === 'x' ? frameBounds.width : frameBounds.height)) * 100;
  }

  private clearPhotoFocusError(row: FormGroup): void {
    this.photoFocusErrors.update((errors) => {
      if (!errors.has(row)) return errors;
      const next = new Set(errors);
      next.delete(row);
      return next;
    });
  }

  private focusPhotoPreview(row: FormGroup): void {
    const index = this.imageRows.controls.indexOf(row);
    afterNextRender(
      () => {
        const preview = this.elementRef.nativeElement.querySelector(
          `.image-row[data-image-index="${index}"] .preview-frame`,
        ) as HTMLElement | null;
        preview?.scrollIntoView?.({ block: 'center' });
        preview?.focus();
      },
      { injector: this.injector },
    );
  }

  private focusRangeAreas(): void {
    afterNextRender(
      () => {
        const fieldset = this.elementRef.nativeElement.querySelector(
          '#game-range-areas',
        ) as HTMLElement | null;
        fieldset?.scrollIntoView?.({ block: 'center' });
        fieldset?.focus();
      },
      { injector: this.injector },
    );
  }

  private openCollapsedFormSections(): void {
    this.collapsedFormSections.set(new Set());
  }

  protected formSectionOpen(section: FormSection): boolean {
    return !this.collapsedFormSections().has(section);
  }

  protected toggleFormSection(section: FormSection): void {
    this.collapsedFormSections.update((collapsed) => {
      const next = new Set(collapsed);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  }

  private focusFirstInvalidControl(): void {
    afterNextRender(
      () => {
        const invalidFields = this.elementRef.nativeElement.querySelectorAll(
          'form [aria-invalid="true"]',
        ) as NodeListOf<HTMLElement>;
        this.invalidFieldCount.set(invalidFields.length);
        const control = invalidFields.item(0);
        control?.scrollIntoView?.({ block: 'center' });
        control?.focus();
      },
      { injector: this.injector },
    );
  }

  private refreshInvalidFieldCount(): void {
    if (!this.submitAttempted()) return;
    afterNextRender(
      () => {
        this.invalidFieldCount.set(
          this.elementRef.nativeElement.querySelectorAll('form [aria-invalid="true"]').length,
        );
      },
      { injector: this.injector },
    );
  }

  private focusImageUrl(index: number): void {
    afterNextRender(
      () => {
        const input = this.elementRef.nativeElement.querySelector(
          `.image-row[data-image-index="${index}"] input[formControlName="url"]`,
        ) as HTMLInputElement | null;
        input?.scrollIntoView?.({ block: 'center' });
        input?.focus();
      },
      { injector: this.injector },
    );
  }

  private normalizeImageUrl(value: string): string {
    try {
      const trimmed = value.trim();
      const url = new URL(trimmed);
      const queryStart = trimmed.indexOf('?');
      if (queryStart < 0 || !url.search) return this.normalizeWikimediaThumb(trimmed);
      const fragmentStart = trimmed.indexOf('#', queryStart);
      const queryParts = url.search.slice(1).split('&').filter(Boolean);
      const retainedParts = queryParts.filter((part) => {
        const separator = part.indexOf('=');
        const key = separator < 0 ? part : part.slice(0, separator);
        let decodedKey = key;
        try {
          decodedKey = decodeURIComponent(key);
        } catch {}
        return !decodedKey.startsWith('utm_') && !decodedKey.toLowerCase().startsWith('utm_');
      });
      const baseUrl =
        fragmentStart < 0
          ? trimmed.slice(0, queryStart)
          : trimmed.slice(0, queryStart) + trimmed.slice(fragmentStart);
      const cleaned =
        retainedParts.length === 0
          ? baseUrl
          : trimmed.slice(0, queryStart) +
            '?' +
            retainedParts.join('&') +
            (fragmentStart < 0 ? '' : trimmed.slice(fragmentStart));
      return this.normalizeWikimediaThumb(cleaned);
    } catch {
      return value.trim();
    }
  }

  private normalizeWikimediaThumb(value: string): string {
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase();
      if (
        (host !== 'upload.wikimedia.org' && host !== 'thumb.wikimedia.org') ||
        !url.pathname.includes('/thumb/')
      ) {
        return value;
      }
      const normalizedPath = url.pathname.replace(/\/\d+px-/g, '/1280px-');
      return `${url.protocol}//${url.host}${normalizedPath}`;
    } catch {
      return value;
    }
  }

  private isOpenverseReference(value: string): boolean {
    try {
      const host = new URL(value).hostname.toLowerCase();
      return host === 'openverse.org' || host.endsWith('.openverse.org');
    } catch {
      return false;
    }
  }

  private coordinateOrNull(value: unknown): number | null {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100
      ? value
      : null;
  }

  private createImageRow(): FormGroup {
    const row = this.fb.group(
      {
        url: ['', [Validators.maxLength(500), Validators.pattern(/^https:\/\/\S+$/)]],
        attribution: ['', [Validators.maxLength(500)]],
        sourcePageUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https:\/\/\S+$/)]],
        licenseName: ['', [Validators.maxLength(80)]],
        licenseUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https:\/\/\S+$/)]],
        focusX: [
          null as number | null,
          [Validators.min(0), Validators.max(100), Validators.pattern(/^\d+$/)],
        ],
        focusY: [
          null as number | null,
          [Validators.min(0), Validators.max(100), Validators.pattern(/^\d+$/)],
        ],
      },
      {
        validators: (group: AbstractControl): ValidationErrors | null => {
          const x = group.get('focusX')?.value;
          const y = group.get('focusY')?.value;
          const hasX = x !== null && x !== undefined && x !== '';
          const hasY = y !== null && y !== undefined && y !== '';
          return hasX === hasY ? null : { focusPointPair: true };
        },
      },
    );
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
        if (url !== previousUrl) this.onImageUrlChanged(row, url, previousUrl);
        previousUrl = url;
      });
    return row;
  }

  addImageRow(): void {
    if (this.imageRows.length >= this.maxImages()) return;
    this.imageRows.push(this.createImageRow());
  }

  addCommonsPhotos(candidates: CommonsPhotoCandidate[]): void {
    const available = Math.max(0, this.maxImages() - this.currentPhotoCount());
    if (available === 0) return;

    const existingKeys = new Set(this.currentPhotoKeys());
    const addedRows: FormGroup[] = [];
    for (const candidate of candidates) {
      if (addedRows.length >= available) break;
      const keys = photoKeys(candidate.url);
      if (Array.from(keys).some((key) => existingKeys.has(key))) continue;

      let row = this.imageRows.controls.find(
        (control) => this.text(control.get('url')?.value) === null,
      );
      if (!row) {
        if (this.imageRows.length >= this.maxImages()) break;
        row = this.createImageRow();
        this.imageRows.push(row);
      }

      this.existingImageOpenverseIds.delete(row);
      row.patchValue({
        url: candidate.url,
        attribution: candidate.attribution ?? '',
        sourcePageUrl: candidate.sourcePageUrl ?? '',
        licenseName: candidate.licenseName ?? '',
        licenseUrl: candidate.licenseUrl ?? '',
        focusX: null,
        focusY: null,
      });
      const lookup: ImageCreditLookup = {
        url: candidate.url,
        attribution: candidate.attribution,
        sourcePageUrl: candidate.sourcePageUrl,
        licenseName: candidate.licenseName,
        licenseUrl: candidate.licenseUrl,
        licenseId: candidate.licenseId,
        width: candidate.width,
        height: candidate.height,
        usedOnAnimal: candidate.usedOnAnimal,
      };
      this.lookupResults.update((results) => new Map(results).set(row, lookup));
      for (const key of keys) existingKeys.add(key);
      this.setImageCreditLookupMessage(row, '');
      addedRows.push(row);
    }

    if (addedRows.length === 0) return;
    this.form.markAsDirty();
    const hasFreeSlots = this.maxImages() - this.currentPhotoCount() > 0;
    this.commonsPhotoPickerOpen.set(hasFreeSlots);
    this.commonsPhotoPickerStatus.set(
      `Added ${addedRows.length} ${pluralWord(addedRows.length, { one: 'photo', other: 'photos' })}. Tap each photo to set its focus point.`,
    );
    this.focusPhotoPreview(addedRows[0]);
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
    if (index >= 0 && index < this.imageRows.length) {
      const row = this.imageRows.at(index) as FormGroup;
      if (index === 0 && this.imageRows.length === 1 && this.text(row.get('url')?.value) === null) {
        return;
      }
      this.imageRows.removeAt(index);
      this.importedImageCredits.delete(row);
      this.imageCreditLookups.delete(row);
      this.existingImageOpenverseIds.delete(row);
      this.pendingImageCreditLookups.delete(row);
      this.lookupResults.update((results) => {
        const next = new Map(results);
        next.delete(row);
        return next;
      });
      this.clearPhotoFocusError(row);
      this.setImageCreditLookupMessage(row, '');
      if (this.imageRows.length === 0) this.imageRows.push(this.createImageRow());
    }
  }

  get imageRows(): FormArray<FormGroup> {
    return this.form.get('images') as FormArray<FormGroup>;
  }

  private loadAnimal(id: number): void {
    this.loadingAnimal.set(true);
    this.rangeAreasChanged.set(false);
    this.iucnStatusSourceHint.set(null);
    this.wikiHabitatSuggested.set(false);
    this.appliedRangeSuggestion = null;
    this.existingFactSources = [];
    this.error.set('');
    this.resetImageCreditState();
    forkJoin({
      animal: this.animalService.getById(id),
      images: this.animalService.getImages(id),
    }).subscribe({
      next: ({ animal, images }) => {
        this.existingFactSources = [...(animal.factSources ?? [])];
        const assessmentYear = animal.iucnAssessmentYear;
        const iucnStatus = animal.iucnStatus?.trim().toLowerCase() ?? '';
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
          iucnStatus,
          iucnTaxonId: animal.iucnTaxonId ?? null,
          habitatTypes: [...(animal.habitatTypes ?? [])],
          rangeRegion: animal.rangeRegion ?? '',
          rangeKind: animal.rangeKind === 'endemicTo' ? 'endemicTo' : 'foundIn',
          dangerLevel: animal.dangerLevel ?? '',
          activityPattern: animal.activityPattern ?? '',
          skittishness: animal.skittishness ?? '',
          handlingOk:
            animal.handlingOk === true ? 'true' : animal.handlingOk === false ? 'false' : '',
          profile: animal.profile ?? '',
          sourceUrl: animal.sourceUrl ?? '',
        });
        if (!iucnStatus) this.form.controls.iucnStatus.markAsTouched();
        this.enableMeasurementControls();
        this.measurementRows.set([]);
        this.unknownFacts.set(new Set());
        this.selectedRangeAreas.set([...(animal.rangeAreas ?? [])]);
        this.rangeAreasChanged.set(false);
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
        const unknownFacts = (animal.unknownFacts ?? []).filter((fact): fact is MeasurementKind =>
          this.measurementKinds.includes(fact as MeasurementKind),
        );
        for (const kind of unknownFacts) {
          if (!this.measurementRows().includes(kind)) {
            this.insertMeasurementRow(kind);
          }
          this.setMeasurementUnknown(kind, true);
        }
        this.baselineKeys.set(
          new Set(
            checkAnimalPlausibility(this.plausibilityInput(false)).map((warning) => warning.key),
          ),
        );
        this.originalCaptions.clear();
        this.originalImages.clear();
        this.loadedImageUrls.clear();
        for (const image of images) {
          const normalized = this.normalizeImageUrl(image.url);
          this.originalImages.set(normalized, image);
          this.loadedImageUrls.add(normalized);
          this.originalCaptions.set(normalized, image.caption);
        }
        while (this.imageRows.length > Math.max(1, images.length)) {
          this.imageRows.removeAt(this.imageRows.length - 1);
        }
        if (images.length === 0) {
          const row = this.imageRows.at(0) as FormGroup;
          row.reset({
            url: '',
            attribution: '',
            sourcePageUrl: '',
            licenseName: '',
            licenseUrl: '',
            focusX: null,
            focusY: null,
          });
        }
        for (const [index, image] of images.entries()) {
          const row = (this.imageRows.at(index) as FormGroup | undefined) ?? this.createImageRow();
          if (index >= this.imageRows.length) this.imageRows.push(row);
          if (image.openverseId) this.existingImageOpenverseIds.set(row, image.openverseId);
          else this.existingImageOpenverseIds.delete(row);
          row.patchValue({
            url: image.url,
            attribution: image.attribution ?? '',
            sourcePageUrl: image.sourcePageUrl ?? '',
            licenseName: image.licenseName ?? '',
            licenseUrl: image.licenseUrl ?? '',
            focusX: image.focusX ?? null,
            focusY: image.focusY ?? null,
          });
        }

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
        const row = field as FormGroup;
        const normalized = this.normalizeImageUrl(url);
        const original = this.originalImages.get(normalized);
        const newPhoto = this.isNewPhoto(row);
        const lookup = this.lookupResults().get(row);
        images.push({
          kind: 'unspecified',
          url,
          caption: original?.caption ?? this.originalCaptions.get(normalized) ?? null,
          attribution:
            this.text(field.get('attribution')?.value as string | null) ??
            (newPhoto ? this.text(lookup?.attribution) : null),
          sourcePageUrl:
            this.text(field.get('sourcePageUrl')?.value as string | null) ??
            (newPhoto ? this.text(lookup?.sourcePageUrl) : null),
          licenseName: newPhoto
            ? null
            : this.text(field.get('licenseName')?.value as string | null),
          licenseUrl: newPhoto ? null : this.text(field.get('licenseUrl')?.value as string | null),
          focusX: this.coordinateOrNull(field.get('focusX')?.value),
          focusY: this.coordinateOrNull(field.get('focusY')?.value),
        });
      }
    }
    return images;
  }

  private onImageUrlChanged(row: FormGroup, value: string, previous: string): void {
    const nextUrl = this.normalizeImageUrl(value);
    const previousUrl = this.normalizeImageUrl(previous);
    if (nextUrl === previousUrl) {
      this.setImageCreditLookupMessage(row, '');
      return;
    }

    const lookupResult = this.lookupResults().get(row);
    const isLookupResolvedUrl =
      !!lookupResult && this.normalizeImageUrl(lookupResult.url) === nextUrl;
    if (!isLookupResolvedUrl && this.imageRows.controls.includes(row)) {
      this.existingImageOpenverseIds.delete(row);
      const original = this.originalImages.get(nextUrl);
      if (original) {
        if (original.openverseId) {
          this.existingImageOpenverseIds.set(row, original.openverseId);
        }
        row.patchValue({
          attribution: original.attribution ?? '',
          sourcePageUrl: original.sourcePageUrl ?? '',
          licenseName: original.licenseName ?? '',
          licenseUrl: original.licenseUrl ?? '',
          focusX: original.focusX ?? null,
          focusY: original.focusY ?? null,
        });
      } else {
        row.patchValue({
          attribution: '',
          sourcePageUrl: '',
          licenseName: '',
          licenseUrl: '',
          focusX: null,
          focusY: null,
        });
        this.importedImageCredits.delete(row);
      }
      this.clearPhotoFocusError(row);
    }

    if (!isLookupResolvedUrl) {
      this.imageCreditLookups.delete(row);
      this.pendingImageCreditLookups.delete(row);
      this.lookupResults.update((results) => {
        const next = new Map(results);
        next.delete(row);
        return next;
      });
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
    this.originalImages.clear();
    this.existingImageOpenverseIds.clear();
    this.originalCaptions.clear();
    this.loadedImageUrls.clear();
    this.pendingImageCreditLookups.clear();
    this.imageCreditLookupMessages.set(new Map());
    this.lookupResults.set(new Map());
    this.photoFocusErrors.set(new Set());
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
