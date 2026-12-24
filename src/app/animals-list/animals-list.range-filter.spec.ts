import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';

function animal(id: number, commonName: string, rangeAreas: string[] | undefined): Animal {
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
    habitatTypes: ['forest'],
    rangeRegion: null,
    rangeAreas,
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
  animal(1, 'Okapi', ['africa', 'indian ocean']),
  animal(2, 'Tiger', ['asia']),
  animal(3, 'Axolotl', ['north america']),
  animal(4, 'Aye-aye', ['AFRICA']),
  animal(5, 'Mystery', []),
  animal(6, 'Unknown range', undefined),
  animal(7, 'Kiwi', [' new zealand ']),
];

describe('AnimalsList range filter', () => {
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

  function rangeChips(root: HTMLElement): HTMLButtonElement[] {
    const group = Array.from(root.querySelectorAll('.filter-chips')).find(
      (g) => g.querySelector('.chip-label')?.textContent?.trim() === 'Region:',
    );
    return Array.from(group?.querySelectorAll<HTMLButtonElement>('button.pill') ?? []);
  }

  function chipText(chip: HTMLButtonElement): string {
    return chip.textContent!.replace(/\s+/g, ' ').trim();
  }

  it('lists each range area once, lowercased, sorted, without blanks', async () => {
    const fixture = await setup();
    expect(fixture.componentInstance.availableRangeAreas()).toEqual([
      'africa',
      'asia',
      'indian ocean',
      'new zealand',
      'north america',
    ]);
  });

  it('renders a chip per range area with its label and count', async () => {
    const fixture = await setup();
    const chips = rangeChips(fixture.nativeElement as HTMLElement).map(chipText);
    expect(chips).toEqual([
      'Africa · 2',
      'Asia · 1',
      'Indian Ocean · 1',
      'New Zealand · 1',
      'North America · 1',
    ]);
  });

  it('filters animals to the selected region, including mixed-case stored values', async () => {
    const fixture = await setup();
    const africa = rangeChips(fixture.nativeElement as HTMLElement).find((chip) =>
      chipText(chip).startsWith('Africa'),
    )!;

    africa.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Okapi',
      'Aye-aye',
    ]);
    expect(africa.getAttribute('aria-pressed')).toBe('true');
  });

  it('counts and filters an animal under each of its range areas', async () => {
    const fixture = await setup();
    const chips = rangeChips(fixture.nativeElement as HTMLElement);
    const africa = chips.find((chip) => chipText(chip).startsWith('Africa'))!;
    const indianOcean = chips.find((chip) => chipText(chip).startsWith('Indian Ocean'))!;

    expect(chipText(africa)).toBe('Africa · 2');
    expect(chipText(indianOcean)).toBe('Indian Ocean · 1');
    indianOcean.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Okapi',
    ]);
    africa.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Okapi',
      'Aye-aye',
    ]);
  });

  it('hides animals with no range areas after a region is selected', async () => {
    const fixture = await setup();
    fixture.componentInstance.selectedRangeAreas.set(new Set(['asia']));

    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Tiger',
    ]);
    expect(
      fixture.componentInstance.filteredAnimals().some((entry) => entry.commonName === 'Mystery'),
    ).toBe(false);
  });

  it('combines several selected regions', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.selectedRangeAreas.set(new Set(['asia', 'new zealand']));
    expect(
      component
        .filteredAnimals()
        .map((entry) => entry.id)
        .sort(),
    ).toEqual([2, 7]);
  });

  it('removes a region when its active filter is removed', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.selectedRangeAreas.set(new Set(['africa']));
    const filter = component.activeFilters().find((item) => item.type === 'range')!;
    component.removeFilter(filter);
    expect(component.selectedRangeAreas().has('africa')).toBe(false);
    expect(component.filteredAnimals().length).toBe(7);
  });

  it('counts selected regions in the active filter count', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.selectedRangeAreas.set(new Set(['africa', 'asia']));
    expect(component.activeFilterCount()).toBe(2);
  });

  it('clears the region selection with clear all', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.selectedRangeAreas.set(new Set(['africa']));
    component.clearAll();
    expect(component.selectedRangeAreas().size).toBe(0);
    expect(component.filteredAnimals().length).toBe(7);
  });

  it('applies a regions chip link and matches mixed-case stored range areas', async () => {
    const fixture = await setup(animals, { range: 'AFRICA,unknown' });

    expect(fixture.componentInstance.selectedRangeAreas()).toEqual(new Set(['africa']));
    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Okapi',
      'Aye-aye',
    ]);
    expect(
      fixture.componentInstance.filteredAnimals().some((entry) => entry.commonName === 'Mystery'),
    ).toBe(false);
  });

  it('shows animals from every region in a shared multi-region link', async () => {
    const fixture = await setup(animals, { range: 'africa,asia' });

    expect(fixture.componentInstance.selectedRangeAreas()).toEqual(new Set(['africa', 'asia']));
    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Okapi',
      'Tiger',
      'Aye-aye',
    ]);
  });
});
