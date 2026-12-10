export interface AnimalStats {
  totalAnimals: number;
  animalsMissingRangeAreas: number;
  byClass: Record<string, number>,
  byIucnStatus: Record<string, number>,
  byHabitatType: Record<string, number>,
}
