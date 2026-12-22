import { ParamMap, Params } from '@angular/router';
import { HABITAT_TYPES } from '../shared/habitat-types';
import { IUCN_STATUSES_ORDER } from '../shared/iucn';
import { RANGE_AREA_IDS } from '../shared/range-areas';
import { SortOption } from './animal-list-state';

const TAXONOMIC_CLASSES = ['mammal', 'bird', 'reptile', 'amphibian', 'fish', 'invertebrate'];
const SORT_OPTIONS: SortOption[] = [
  'relevance',
  'name-asc',
  'name-desc',
  'length-desc',
  'length-asc',
  'weight-desc',
  'weight-asc',
  'newest',
];

export interface ListQueryFilters {
  query?: string;
  classes?: string[];
  habitats?: string[];
  statuses?: string[];
  ranges?: string[];
  favoritesOnly?: boolean;
  sortBy?: SortOption;
  lengthFrom?: number;
  lengthTo?: number;
  weightFrom?: number;
  weightTo?: number;
}

export interface ListQueryState {
  query: string;
  classes: Iterable<string>;
  habitats: Iterable<string>;
  statuses: Iterable<string>;
  ranges: Iterable<string>;
  favoritesOnly: boolean;
  sortBy: SortOption;
  lengthFrom: number | null;
  lengthTo: number | null;
  weightFrom: number | null;
  weightTo: number | null;
}

function parseValues(value: string | null, allowed: readonly string[]): string[] {
  if (!value) return [];
  const allowedValues = new Set(allowed);
  return [...new Set(value.split(',').map((item) => item.trim().toLowerCase()))].filter((item) =>
    allowedValues.has(item),
  );
}

function parseNumber(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function parseListQueryParams(params: ParamMap): ListQueryFilters | null {
  const filters: ListQueryFilters = {};
  const query = params.get('q');
  if (query?.trim()) filters.query = query;

  const classes = parseValues(params.get('class'), TAXONOMIC_CLASSES);
  if (classes.length) filters.classes = classes;

  const habitats = parseValues(params.get('habitat'), HABITAT_TYPES);
  if (habitats.length) filters.habitats = habitats;

  const statuses = parseValues(params.get('status'), IUCN_STATUSES_ORDER);
  if (statuses.length) filters.statuses = statuses;

  const ranges = parseValues(params.get('range'), RANGE_AREA_IDS);
  if (ranges.length) filters.ranges = ranges;

  if (params.get('favorites') === '1') filters.favoritesOnly = true;

  const sort = params.get('sort') as SortOption | null;
  if (sort && SORT_OPTIONS.includes(sort)) filters.sortBy = sort;

  const lengthFrom = parseNumber(params.get('lengthFrom'));
  const lengthTo = parseNumber(params.get('lengthTo'));
  const weightFrom = parseNumber(params.get('weightFrom'));
  const weightTo = parseNumber(params.get('weightTo'));
  if (lengthFrom !== undefined) filters.lengthFrom = lengthFrom;
  if (lengthTo !== undefined) filters.lengthTo = lengthTo;
  if (weightFrom !== undefined) filters.weightFrom = weightFrom;
  if (weightTo !== undefined) filters.weightTo = weightTo;

  return Object.keys(filters).length ? filters : null;
}

export function serializeListQueryParams(state: ListQueryState): Params {
  const params: Params = {};
  const query = state.query.trim();
  if (query) params['q'] = query;
  const classes = [...state.classes].sort();
  const habitats = [...state.habitats].sort();
  const statuses = [...state.statuses].sort();
  const ranges = [...state.ranges].sort();
  if (classes.length) params['class'] = classes.join(',');
  if (habitats.length) params['habitat'] = habitats.join(',');
  if (statuses.length) params['status'] = statuses.join(',');
  if (ranges.length) params['range'] = ranges.join(',');
  if (state.favoritesOnly) params['favorites'] = '1';
  if (state.sortBy !== 'relevance') params['sort'] = state.sortBy;
  if (state.lengthFrom !== null) params['lengthFrom'] = String(state.lengthFrom);
  if (state.lengthTo !== null) params['lengthTo'] = String(state.lengthTo);
  if (state.weightFrom !== null) params['weightFrom'] = String(state.weightFrom);
  if (state.weightTo !== null) params['weightTo'] = String(state.weightTo);
  return params;
}

export function listQueryParamsEqual(left: Params, right: ParamMap | Params): boolean {
  const normalizedLeft = normalizeParams(left);
  const normalizedRight =
    'keys' in right && typeof right.get === 'function'
      ? normalizeParams(
          Object.fromEntries(
            (right as ParamMap).keys.map((key) => [key, (right as ParamMap).get(key)]),
          ),
        )
      : normalizeParams(right as Params);
  const keys = new Set([...Object.keys(normalizedLeft), ...Object.keys(normalizedRight)]);
  for (const key of keys) {
    if ((normalizedLeft[key] ?? null) !== (normalizedRight[key] ?? null)) return false;
  }
  return true;
}

function normalizeParams(params: Params): Record<string, string> {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '') continue;
    normalized[key] = Array.isArray(value) ? value.join(',') : String(value);
  }
  return normalized;
}
