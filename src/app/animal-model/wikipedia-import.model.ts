import type { AnimalDatasetKey, RangeKind } from './animal.model';

export type RangeSuggestionSourceKey =
  | 'iucn'
  | 'mdd'
  | 'fishbase_range'
  | 'sealifebase_range'
  | 'gbif'
  | 'worms'
  | 'amphibiaweb';
export type RangeSuggestionSourceOutcome =
  | 'found'
  | 'nothing'
  | 'not_applicable'
  | 'skipped'
  | 'unavailable';

export interface RangeSuggestionSupplementalSource {
  label: string;
  sourceUrl: string | null;
  licenceName: string | null;
  licenceUrl: string | null;
  citation: string | null;
}

export interface RangeSuggestionAttribution {
  licenceName: string | null;
  licenceUrl: string | null;
  citation: string | null;
  nonCommercialOnly: boolean;
  supplementalSources: RangeSuggestionSupplementalSource[];
}

export interface RangeSuggestion {
  sourceKind: 'dataset' | 'iucn' | 'gbif';
  datasetKey: AnimalDatasetKey | null;
  label: string;
  sourceUrl: string | null;
  detail: string | null;
  countries: string[];
  countryCount: number;
  areas: string[];
  suggestedRangeKind: RangeKind;
  suggestedRangeRegion: string | null;
  warnings: string[];
  attribution: RangeSuggestionAttribution | null;
}

export interface RangeSourcesTried {
  source: RangeSuggestionSourceKey;
  outcome: RangeSuggestionSourceOutcome;
  reason: string | null;
}

export interface WikipediaImport {
  commonName: string | null;
  scientificName: string | null;
  family: string | null;
  taxonomicClass: string | null;
  lengthMmMin: number | null;
  lengthMmMax: number | null;
  heightMmMin: number | null;
  heightMmMax: number | null;
  weightGramsMin: number | null;
  weightGramsMax: number | null;
  lifespanMonthsMin: number | null;
  lifespanMonthsMax: number | null;
  iucnStatus: string | null;
  iucnTaxonId: number | null;
  habitat: string | null;
  suggestedHabitatTypes: string[];
  profile: string | null;
  imageUrl: string | null;
  attribution: string | null;
  sourcePageUrl: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  sourceUrl: string | null;
  warnings: string[];
  rangeRegion?: string | null;
  rangeSuggestion?: RangeSuggestion | null;
  rangeSourcesTried?: RangeSourcesTried[];
}
