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
  rangeRegion: string | null;
  profile: string | null;
  imageUrl: string | null;
  attribution: string | null;
  sourcePageUrl: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  sourceUrl: string | null;
  warnings: string[];
}
