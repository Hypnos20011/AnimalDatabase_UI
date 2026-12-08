import type { PhotoMedia } from '../shared/photo-source';

export interface AnimalImage {
  id: number;
  animalId: number;
  kind: string;
  url: string;
  caption: string | null;
  attribution: string | null;
  sourcePageUrl: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  media: PhotoMedia | null;
  sortOrder: number;
  createdAt: string;
}
