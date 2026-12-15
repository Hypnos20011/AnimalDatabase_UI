import {
  Component,
  computed,
  effect,
  inject,
  input,
  OnInit,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of, Subscription } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { HttpErrorResponse } from '@angular/common/http';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { displayLabel } from '../shared/display-labels';
import { formatMeasurementRange, MeasurementKind } from '../shared/unit-conversion';
import { profileSnippet, splitProfile } from '../shared/profile';
import { PhotoSource, photoSource } from '../shared/photo-source';
import { AdminKeyService } from '../admin/admin-key.service';
import { COMPARE_MAX, CompareService } from './compare.service';
import { isKnownIucnStatus } from '../shared/iucn';
import { heightMeasurementLabel, isMeasurementVisibleForClass } from '../shared/measurement-fields';
import { rangeSentence } from '../shared/range-sentence';
import { NoPhotoPlaceholder } from '../shared/no-photo-placeholder/no-photo-placeholder';

export interface CompareRow {
  key: string;
  label: string;
  hideLabel?: boolean;
  values: string[];
  same: boolean;
}

type LoadResult = { id: number; animal: Animal | null; missing: boolean };

@Component({
  selector: 'app-compare',
  imports: [RouterLink, NoPhotoPlaceholder],
  templateUrl: './compare.html',
  styleUrl: './compare.css',
})
export class Compare implements OnInit {
  ids = input<string>();

  private animalService = inject(AnimalService);
  private router = inject(Router);
  private admin = inject(AdminKeyService);
  protected compare = inject(CompareService);
  private request?: Subscription;
  private loadedKey: string | null | undefined;
  private readonly fallbackPhotoIds = signal<Set<number>>(new Set());
  private readonly failedPhotoIds = signal<Set<number>>(new Set());
  protected photoSourceFor(animal: Animal): PhotoSource | null {
    if (this.failedPhotoIds().has(animal.id)) return null;
    const media = this.fallbackPhotoIds().has(animal.id) ? null : animal.thumbnail;
    return photoSource(animal.thumbnailUrl, media);
  }

  protected onPhotoError(animal: Animal): void {
    if (this.photoSourceFor(animal)?.selfHosted) {
      this.fallbackPhotoIds.update((ids) => new Set(ids).add(animal.id));
    } else {
      this.failedPhotoIds.update((ids) => new Set(ids).add(animal.id));
    }
  }

  animals = signal<Animal[]>([]);
  loading = signal(false);
  error = signal(false);
  selection = this.compare.selection;
  ready = this.compare.ready;

  pending = computed(() => {
    const first = this.selection()[0];
    return first && !this.ready() ? first : null;
  });

  rows = computed<CompareRow[]>(() => {
    const animals = this.animals();
    if (animals.length !== COMPARE_MAX) return [];
    const units = {
      month: { one: 'month', other: 'months' },
      year: { one: 'year', other: 'years' },
    };
    const unknown = 'Unknown';
    const empty = '—';
    const range = (
      animal: Animal,
      min: number | null,
      max: number | null,
      kind: MeasurementKind,
    ) =>
      !isMeasurementVisibleForClass(kind, animal.taxonomicClass, min, max)
        ? 'Not applicable'
        : formatMeasurementRange(min, max, kind, units) ||
          (animal.unknownFacts?.includes(kind) ? unknown : empty);
    const text = (value: string | null | undefined) => value?.trim() || unknown;
    const hideRangeLabel = animals.some((animal) => animal.rangeKind != null);
    const hasWingspan = animals.some(
      (animal) =>
        isMeasurementVisibleForClass(
          'wingspan',
          animal.taxonomicClass,
          animal.wingspanMmMin,
          animal.wingspanMmMax,
        ) &&
        (animal.wingspanMmMin != null ||
          animal.wingspanMmMax != null ||
          animal.unknownFacts?.includes('wingspan')),
    );
    const hasLegSpan = animals.some(
      (animal) =>
        isMeasurementVisibleForClass(
          'legSpan',
          animal.taxonomicClass,
          animal.legSpanMmMin,
          animal.legSpanMmMax,
        ) &&
        (animal.legSpanMmMin != null ||
          animal.legSpanMmMax != null ||
          animal.unknownFacts?.includes('legSpan')),
    );
    const heightLabel = heightMeasurementLabel(
      animals.every((animal) => animal.taxonomicClass?.trim().toLowerCase() === 'mammal')
        ? 'mammal'
        : null,
    );
    const spec: {
      key: string;
      label: string;
      hideLabel?: boolean;
      value: (a: Animal) => string;
    }[] = [
      {
        key: 'scientificName',
        label: 'Scientific name',
        value: (a) => text(a.scientificName),
      },
      {
        key: 'class',
        label: 'Class',
        value: (a) => (a.taxonomicClass ? displayLabel('class', a.taxonomicClass) : unknown),
      },
      { key: 'family', label: 'Family', value: (a) => text(a.family) },
      {
        key: 'habitatTypes',
        label: 'Habitat',
        value: (a) =>
          (a.habitatTypes ?? []).map((habitat) => displayLabel('habitat', habitat)).join(', ') ||
          unknown,
      },
      {
        key: 'range',
        label: 'Range / region',
        hideLabel: hideRangeLabel,
        value: (a) => rangeSentence(a) ?? text(a.rangeRegion),
      },
      {
        key: 'length',
        label: 'Body length',
        value: (a) => range(a, a.lengthMmMin, a.lengthMmMax, 'length'),
      },
      ...(hasWingspan
        ? [
            {
              key: 'wingspan',
              label: 'Wingspan',
              value: (a: Animal) =>
                range(a, a.wingspanMmMin ?? null, a.wingspanMmMax ?? null, 'wingspan'),
            },
          ]
        : []),
      ...(hasLegSpan
        ? [
            {
              key: 'legSpan',
              label: 'Leg span',
              value: (a: Animal) =>
                range(a, a.legSpanMmMin ?? null, a.legSpanMmMax ?? null, 'legSpan'),
            },
          ]
        : []),
      {
        key: 'height',
        label: heightLabel,
        value: (a) => range(a, a.heightMmMin, a.heightMmMax, 'height'),
      },
      {
        key: 'weight',
        label: 'Weight',
        value: (a) => range(a, a.weightGramsMin, a.weightGramsMax, 'weight'),
      },
      {
        key: 'lifespan',
        label: 'Lifespan',
        value: (a) => range(a, a.lifespanMonthsMin, a.lifespanMonthsMax, 'lifespan'),
      },
      {
        key: 'iucn',
        label: 'IUCN status',
        value: (a) => {
          if (!a.iucnStatus?.trim()) return unknown;
          return isKnownIucnStatus(a.iucnStatus)
            ? displayLabel('iucn', a.iucnStatus.trim().toLowerCase())
            : empty;
        },
      },
    ];
    return spec.map((row) => {
      const values = animals.map(row.value);
      return {
        key: row.key,
        label: row.label,
        hideLabel: row.hideLabel,
        values,
        same: values[0] === values[1] && values[0] !== unknown && values[0] !== empty,
      };
    });
  });

  highlights = computed(() =>
    this.animals().map((animal) => {
      const parts = splitProfile(animal.profile);
      if (parts.funFact) return { kind: 'funFact' as const, text: profileSnippet(parts.funFact) };
      if (parts.text) return { kind: 'profile' as const, text: profileSnippet(parts.text) };
      return null;
    }),
  );

  private initialized = signal(false);

  constructor() {
    effect(() => {
      if (!this.initialized()) return;
      const ids = this.compare.ids();
      const key = this.admin.key();
      untracked(() => {
        if (this.loadedKey !== undefined && this.loadedKey !== key) {
          this.animals.set([]);
        }
        this.loadedKey = key;
        this.syncUrl(ids);
        this.load(ids);
      });
    });
  }

  ngOnInit(): void {
    const fromUrl = parseIds(this.ids());
    if (fromUrl.length === COMPARE_MAX && fromUrl.join(',') !== this.compare.ids().join(',')) {
      const names = new Map(this.compare.selection().map((item) => [item.id, item.commonName]));
      this.compare.set(fromUrl.map((id) => ({ id, commonName: names.get(id) ?? '' })));
    }
    this.initialized.set(true);
  }

  private load(ids: number[]): void {
    this.request?.unsubscribe();
    this.error.set(false);
    if (ids.length !== COMPARE_MAX) {
      this.animals.set([]);
      this.loading.set(false);
      return;
    }
    const current = this.animals();
    const sameSet =
      current.length === COMPARE_MAX && ids.every((id) => current.some((a) => a.id === id));
    if (sameSet) {
      this.animals.set(ids.map((id) => current.find((animal) => animal.id === id)!));
      this.loading.set(false);
      return;
    }
    if (!sameSet) {
      this.animals.set([]);
    }
    this.loading.set(true);
    this.request = forkJoin(
      ids.map((id) =>
        this.animalService.getById(id).pipe(
          map((animal): LoadResult => ({ id, animal, missing: false })),
          catchError((error: unknown) =>
            of<LoadResult>({
              id,
              animal: null,
              missing: error instanceof HttpErrorResponse && error.status === 404,
            }),
          ),
        ),
      ),
    ).subscribe((results) => {
      this.loading.set(false);
      const missing = results.filter((result) => result.missing);
      if (missing.length > 0) {
        missing.forEach((result) => this.compare.remove(result.id));
        return;
      }
      if (results.some((result) => !result.animal)) {
        this.animals.set([]);
        this.error.set(true);
        return;
      }
      const animals = results.map((result) => result.animal!);
      animals.forEach((animal) => this.compare.rename(animal.id, animal.commonName));
      this.animals.set(animals);
    });
  }

  private syncUrl(ids: number[]): void {
    const value = ids.length === COMPARE_MAX ? ids.join(',') : null;
    if ((this.ids() ?? null) === value) return;
    this.router.navigate([], {
      queryParams: { ids: value },
      replaceUrl: true,
    });
  }

  swap(): void {
    this.compare.swap();
  }

  clear(): void {
    this.compare.clear();
  }

  remove(id: number): void {
    this.compare.remove(id);
  }

  removeLabel(animal: Animal): string {
    return `Remove ${animal.commonName} from compare`;
  }

  highlightLabel(kind: 'funFact' | 'profile'): string {
    return kind === 'funFact' ? 'Did you know?' : 'Profile';
  }
}

export function parseIds(value: string | null | undefined): number[] {
  if (!value) return [];
  const ids = value
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((id) => Number.isInteger(id) && id > 0);
  return Array.from(new Set(ids)).slice(0, COMPARE_MAX);
}
