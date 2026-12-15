import type { PhotoMedia } from '../shared/photo-source';

export type AnimalReviewStatus = 'pending' | 'approved' | 'rejected';
export type AnimalSubmitter = 'tester' | 'admin';
export const DANGER_LEVEL_OPTIONS = [
  { value: 'Harmless', label: 'Harmless' },
  { value: 'Mild', label: 'Mild (painful bite or sting)' },
  { value: 'Venomous', label: 'Venomous' },
  { value: 'Dangerous', label: 'Dangerous' },
] as const;
export const ACTIVITY_PATTERN_OPTIONS = [
  { value: 'Diurnal', label: 'Diurnal' },
  { value: 'Nocturnal', label: 'Nocturnal' },
  { value: 'Crepuscular', label: 'Crepuscular' },
  { value: 'Cathemeral', label: 'Cathemeral' },
] as const;
export const SKITTISHNESS_OPTIONS = [
  { value: 'Low', label: 'Low' },
  { value: 'Medium', label: 'Medium' },
  { value: 'High', label: 'High' },
] as const;
export const RANGE_KIND_OPTIONS = [
  { value: 'foundIn', label: 'Found in' },
  { value: 'endemicTo', label: 'Endemic to' },
] as const;

export type DangerLevel = (typeof DANGER_LEVEL_OPTIONS)[number]['value'];
export type ActivityPattern = (typeof ACTIVITY_PATTERN_OPTIONS)[number]['value'];
export type Skittishness = (typeof SKITTISHNESS_OPTIONS)[number]['value'];
export type RangeKind = (typeof RANGE_KIND_OPTIONS)[number]['value'];

export type AnimalFact = 'range' | 'length' | 'height' | 'weight' | 'lifespan' | 'wingspan' | 'leg_span';
export type AnimalFactSourceKind = 'dataset' | 'iucn' | 'gbif' | 'wikipedia' | 'manual';
export type AnimalDatasetKey = 'mdd' | 'fishbase_range' | 'sealifebase_range';

export interface AnimalFactSource {
  fact: AnimalFact;
  sourceKind: AnimalFactSourceKind;
  datasetKey?: AnimalDatasetKey | null;
  label?: string | null;
  sourceUrl?: string | null;
  detail?: string | null;
  licenceName?: string | null;
  licenceUrl?: string | null;
  licenseName?: string | null;
  licenseUrl?: string | null;
}

export interface Animal {
  id: number;
  commonName: string;
  scientificName: string | null;
  family: string | null;
  taxonomicClass: string | null;
  lengthMmMin: number | null;
  lengthMmMax: number | null;
  wingspanMmMin: number | null;
  wingspanMmMax: number | null;
  legSpanMmMin: number | null;
  legSpanMmMax: number | null;
  heightMmMin: number | null;
  heightMmMax: number | null;
  weightGramsMin: number | null;
  weightGramsMax: number | null;
  lifespanMonthsMin: number | null;
  lifespanMonthsMax: number | null;
  iucnStatus: string | null;
  iucnTaxonId: number | null;
  iucnStatusSource?: string | null;
  iucnAssessmentYear?: number | null;
  iucnRedListVersion?: string | null;
  iucnAssessmentUrl?: string | null;
  habitat: string | null;
  habitatTypes: string[];
  rangeAreas?: string[];
  unknownFacts?: string[];
  rangeRegion: string | null;
  dangerLevel: DangerLevel | null;
  activityPattern: ActivityPattern | null;
  skittishness: Skittishness | null;
  handlingOk: boolean | null;
  rangeKind: RangeKind | null;
  factSources?: AnimalFactSource[];
  isEndemic?: true | null;
  endemicTo?: string | null;
  profile: string | null;
  sourceUrl: string | null;
  thumbnailUrl: string | null;
  thumbnail: PhotoMedia | null;
  thumbnailFocusX?: number | null;
  thumbnailFocusY?: number | null;
  status: AnimalReviewStatus;
  submittedBy: AnimalSubmitter;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IucnCitation {
  redListVersion: string | null;
  citation: string | null;
}

export interface NewAnimalImage {
  kind: 'male' | 'female' | 'baby' | 'unspecified';
  url: string;
  caption: string | null;
  attribution: string | null;
  sourcePageUrl: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  focusX: number | null;
  focusY: number | null;
}

export type NewAnimal = Omit<
  Animal,
  | 'id'
  | 'createdAt'
  | 'updatedAt'
  | 'thumbnailUrl'
  | 'thumbnail'
  | 'status'
  | 'submittedBy'
  | 'reviewedAt'
  | 'reviewNote'
  | 'iucnStatusSource'
  | 'iucnAssessmentYear'
  | 'iucnRedListVersion'
  | 'iucnAssessmentUrl'
  | 'habitat'
  | 'dangerLevel'
  | 'activityPattern'
  | 'skittishness'
  | 'handlingOk'
> & {
  dangerLevel?: DangerLevel | null;
  activityPattern?: ActivityPattern | null;
  skittishness?: Skittishness | null;
  handlingOk?: boolean | null;
  images: NewAnimalImage[];
};
