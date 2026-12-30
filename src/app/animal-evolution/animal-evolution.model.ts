export interface EvolutionSource {
  label: string;
  url: string;
}

export interface EvolutionPicture {
  src: string;
  fit: 'contain' | 'cover';
  background: string;
  kind: string;
  attribution: string;
  sourcePageUrl: string;
  licenseName: string;
  licenseUrl: string;
}

export interface EvolutionStop {
  name: string;
  isScientificName: boolean;
  date: string;
  dateUnit: string;
  isToday: boolean;
  relation: string;
  short: string;
  text: string;
  found: string | null;
  source: EvolutionSource | null;
  picture: EvolutionPicture | null;
}

export interface EvolutionFact {
  title: string;
  text: string;
  source: EvolutionSource | null;
}

export interface EvolutionRelatives {
  title: string;
  text: string;
  source: EvolutionSource | null;
  scientificNames: string[];
}

export interface AnimalEvolution {
  scientificName: string;
  lead: string;
  dated: boolean;
  note: string;
  stops: EvolutionStop[];
  facts: EvolutionFact[];
  uncertain: string[];
  relatives: EvolutionRelatives;
}
