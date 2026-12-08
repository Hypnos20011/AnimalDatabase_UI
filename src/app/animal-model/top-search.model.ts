import type { PhotoMedia } from '../shared/photo-source';

export interface TopSearch {
  animalId: number;
  commonName: string;
  thumbnailUrl: string | null;
  thumbnail: PhotoMedia | null;
  searchCount: number;
}
