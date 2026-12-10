import type { PhotoMedia } from '../shared/photo-source';

export type AnimalReviewStatus = 'pending' | 'approved' | 'rejected';
export type AnimalSubmitter = 'tester' | 'admin';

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
  rangeCountries?: string[];
  unknownFacts?: string[];
  rangeRegion: string | null;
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
> & {
  images: NewAnimalImage[];
};
