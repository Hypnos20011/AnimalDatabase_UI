export type DisplayLabelKind = 'class' | 'habitat' | 'iucn';

const LABELS: Record<DisplayLabelKind, Record<string, string>> = {
  class: {
    mammal: 'Mammal',
    bird: 'Bird',
    reptile: 'Reptile',
    amphibian: 'Amphibian',
    fish: 'Fish',
    invertebrate: 'Invertebrate',
    unknown: 'Unknown',
  },
  habitat: {
    forest: 'Forest',
    'tropical rainforest': 'Tropical rainforest',
    grassland: 'Grassland',
    savanna: 'Savanna',
    desert: 'Desert',
    mountains: 'Mountains',
    wetland: 'Wetland',
    freshwater: 'Freshwater',
    ocean: 'Ocean',
    'deep sea': 'Deep sea',
    underground: 'Underground',
    'coral reef': 'Coral reef',
    coast: 'Coast',
    mangroves: 'Mangroves',
    caves: 'Caves',
    islands: 'Islands',
    scrubland: 'Scrubland',
    tundra: 'Tundra',
    urban: 'Urban',
    unknown: 'Unknown',
  },
  iucn: {
    'least concern': 'Least concern',
    'near threatened': 'Near threatened',
    vulnerable: 'Vulnerable',
    endangered: 'Endangered',
    'critically endangered': 'Critically endangered',
    'extinct in the wild': 'Extinct in the wild',
    extinct: 'Extinct',
    'data deficient': 'Data deficient',
    'not evaluated': 'Not evaluated',
  },
};

export function displayLabel(kind: DisplayLabelKind, value: string): string {
  return LABELS[kind][value.trim().toLowerCase()] ?? value;
}
