import { ParamMap } from '@angular/router';
import { HABITAT_TYPES } from '../shared/habitat-types';
import { IUCN_STATUSES_ORDER } from '../shared/iucn';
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
  favoritesOnly?: boolean;
  sortBy?: SortOption;
}

function parseValues(value: string | null, allowed: readonly string[]): string[] {
  if (!value) return [];
  const allowedValues = new Set(allowed);
  return [...new Set(value.split(',').map((item) => item.trim().toLowerCase()))].filter((item) =>
    allowedValues.has(item),
  );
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

  if (params.get('favorites') === '1') filters.favoritesOnly = true;

  const sort = params.get('sort') as SortOption | null;
  if (sort && SORT_OPTIONS.includes(sort)) filters.sortBy = sort;

  return Object.keys(filters).length ? filters : null;
}
