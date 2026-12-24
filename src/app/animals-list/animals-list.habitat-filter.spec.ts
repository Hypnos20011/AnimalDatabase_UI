import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';

function animal(id: number, commonName: string, habitatTypes: string[]): Animal {
  return {
    id,
    commonName,
    scientificName: null,
    family: null,
    taxonomicClass: 'mammal',
    lengthMmMin: null,
    lengthMmMax: null,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    iucnStatus: null,
    habitat: null,
    habitatTypes,
    rangeRegion: null,
    dangerLevel: null,
    activityPattern: null,
    skittishness: null,
    handlingOk: null,
    rangeKind: null,
    profile: null,
    thumbnailUrl: null,
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
  } as unknown as Animal;
}

const animals = [
  animal(1, 'Okapi', ['forest', 'ocean']),
  animal(2, 'Anglerfish', ['deep sea']),
  animal(3, 'Giraffe', ['grassland']),
  animal(4, 'Tapir', ['forest']),
  animal(5, 'Mystery', []),
  animal(6, 'Zebra', ['savanna']),
  animal(7, 'City fox', ['urban', 'coral reef']),
];

describe('AnimalsList habitat filter', () => {
  async function setup(data: Animal[] = animals, params: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: of(convertToParamMap(params)),
            snapshot: { queryParamMap: convertToParamMap(params) },
          },
        },
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(data)) } },
        { provide: SearchService, useValue: { getTop: vi.fn(() => of([])), record: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.componentInstance.filtersOpen.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function habitatChips(root: HTMLElement): HTMLButtonElement[] {
    const group = Array.from(root.querySelectorAll('.filter-chips')).find(
      (g) => g.querySelector('.chip-label')?.textContent?.trim() === 'Habitat:',
    );
    return Array.from(group?.querySelectorAll<HTMLButtonElement>('button.pill') ?? []);
  }

  function statusChips(root: HTMLElement): HTMLButtonElement[] {
    const group = Array.from(root.querySelectorAll('.filter-chips')).find(
      (g) => g.querySelector('.chip-label')?.textContent?.trim() === 'Status:',
    );
    return Array.from(group?.querySelectorAll<HTMLButtonElement>('button.pill') ?? []);
  }

  function chipText(chip: HTMLButtonElement): string {
    return chip.textContent!.replace(/\s+/g, ' ').trim();
  }

  it('lists each habitat type once, sorted, without nulls', async () => {
    const fixture = await setup();
    expect(fixture.componentInstance.availableHabitats()).toEqual([
      'coral reef',
      'deep sea',
      'forest',
      'grassland',
      'ocean',
      'savanna',
      'urban',
    ]);
  });

  it('renders a chip per habitat with its label and count', async () => {
    const fixture = await setup();
    const chips = habitatChips(fixture.nativeElement as HTMLElement).map(chipText);
    expect(chips).toEqual([
      'Coral reef · 1',
      'Deep sea · 1',
      'Forest · 2',
      'Grassland · 1',
      'Ocean · 1',
      'Savanna · 1',
      'Urban · 1',
    ]);
  });

  it('filters animals to the selected savanna habitat', async () => {
    const fixture = await setup();
    const savanna = habitatChips(fixture.nativeElement as HTMLElement).find((chip) =>
      chipText(chip).startsWith('Savanna'),
    )!;

    savanna.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.filteredAnimals().map((a) => a.commonName)).toEqual(['Zebra']);
    expect(savanna.getAttribute('aria-pressed')).toBe('true');
  });

  it('counts and filters an animal under each of its habitat types', async () => {
    const fixture = await setup();
    const chips = habitatChips(fixture.nativeElement as HTMLElement);
    const forest = chips.find((chip) => chipText(chip).startsWith('Forest'))!;
    const ocean = chips.find((chip) => chipText(chip).startsWith('Ocean'))!;

    expect(chipText(forest)).toBe('Forest · 2');
    expect(chipText(ocean)).toBe('Ocean · 1');
    ocean.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Okapi',
    ]);
    forest.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Okapi',
      'Tapir',
    ]);
  });

  it('hides animals with no habitat types after a habitat is selected', async () => {
    const fixture = await setup();
    fixture.componentInstance.selectedHabitats.set(new Set(['ocean']));

    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Okapi',
    ]);
    expect(
      fixture.componentInstance.filteredAnimals().some((entry) => entry.commonName === 'Mystery'),
    ).toBe(false);
  });

  it('orders and filters the not evaluated status chip after data deficient', async () => {
    const statusAnimals = [
      { ...animal(7, 'Endangered', ['forest']), iucnStatus: 'endangered' },
      { ...animal(8, 'Data deficient', ['forest']), iucnStatus: 'data deficient' },
      { ...animal(9, 'Not evaluated', ['forest']), iucnStatus: 'not evaluated' },
    ] as Animal[];
    const fixture = await setup(statusAnimals);
    const chips = statusChips(fixture.nativeElement as HTMLElement);
    const labels = chips.map(chipText);

    expect(labels).toEqual(['Endangered · 1', 'Data deficient · 1', 'Not evaluated · 1']);

    chips[2].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Not evaluated',
    ]);
    expect(chips[2].getAttribute('aria-pressed')).toBe('true');
  });

  it('filters the list to the selected habitat', async () => {
    const fixture = await setup();
    const forest = habitatChips(fixture.nativeElement as HTMLElement).find((chip) =>
      chipText(chip).startsWith('Forest'),
    )!;
    forest.click();
    fixture.detectChanges();
    const names = fixture.componentInstance.filteredAnimals().map((a) => a.commonName);
    expect(names).toEqual(['Okapi', 'Tapir']);
    expect(forest.getAttribute('aria-pressed')).toBe('true');
  });

  it('combines several selected habitats', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.selectedHabitats.set(new Set(['forest', 'deep sea']));
    expect(
      component
        .filteredAnimals()
        .map((a) => a.id)
        .sort(),
    ).toEqual([1, 2, 4]);
  });

  it('removes a habitat when its active filter is removed', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.selectedHabitats.set(new Set(['forest']));
    const filter = component.activeFilters().find((item) => item.type === 'habitat')!;
    component.removeFilter(filter);
    expect(component.selectedHabitats().has('forest')).toBe(false);
    expect(component.filteredAnimals().length).toBe(7);
  });

  it('counts selected habitats in the active filter count', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.selectedHabitats.set(new Set(['forest', 'grassland']));
    expect(component.activeFilterCount()).toBe(2);
  });

  it('clears the habitat selection with clear all', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.selectedHabitats.set(new Set(['forest']));
    component.clearAll();
    expect(component.selectedHabitats().size).toBe(0);
    expect(component.filteredAnimals().length).toBe(7);
  });

  it('applies a habitats-page link, including multi-word values, and ignores unknown habitats', async () => {
    const fixture = await setup(animals, { habitat: 'CORAL REEF,unknown' });

    expect(fixture.componentInstance.selectedHabitats()).toEqual(new Set(['coral reef']));
    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'City fox',
    ]);
    expect(
      fixture.componentInstance.filteredAnimals().some((entry) => entry.commonName === 'Mystery'),
    ).toBe(false);
  });
});
