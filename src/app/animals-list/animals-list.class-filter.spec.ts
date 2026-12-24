import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { provideLockedAdmin } from './animals-list-test-support';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';

function animal(id: number, commonName: string, taxonomicClass: string | null): Animal {
  return {
    id,
    commonName,
    scientificName: null,
    family: null,
    taxonomicClass,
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
  animal(1, 'Okapi', 'mammal'),
  animal(2, 'Shoebill', 'bird'),
  animal(3, 'Axolotl', 'amphibian'),
  animal(4, 'Kiwi', 'bird'),
  animal(5, 'Mystery', null),
  animal(6, 'Gecko', 'reptile'),
];

describe('AnimalsList class filter', () => {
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

  function classChips(root: HTMLElement): HTMLButtonElement[] {
    const group = Array.from(root.querySelectorAll('.filter-chips')).find(
      (g) => g.querySelector('.chip-label')?.textContent?.trim() === 'Class:',
    );
    return Array.from(group?.querySelectorAll<HTMLButtonElement>('button.pill') ?? []);
  }

  function chipText(chip: HTMLButtonElement): string {
    return chip.textContent!.replace(/\s+/g, ' ').trim();
  }

  it('lists each class once, sorted, without blanks', async () => {
    const fixture = await setup();
    expect(fixture.componentInstance.availableClasses()).toEqual([
      'amphibian',
      'bird',
      'mammal',
      'reptile',
    ]);
    expect(classChips(fixture.nativeElement as HTMLElement).map(chipText)).toEqual([
      'Amphibian',
      'Bird',
      'Mammal',
      'Reptile',
    ]);
  });

  it('filters animals to the selected class', async () => {
    const fixture = await setup();
    const bird = classChips(fixture.nativeElement as HTMLElement).find((chip) =>
      chipText(chip).startsWith('Bird'),
    )!;

    bird.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Shoebill',
      'Kiwi',
    ]);
    expect(bird.getAttribute('aria-pressed')).toBe('true');
  });

  it('hides animals with no class after a class is selected', async () => {
    const fixture = await setup();
    fixture.componentInstance.selectedClasses.set(new Set(['mammal']));

    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Okapi',
    ]);
    expect(
      fixture.componentInstance.filteredAnimals().some((entry) => entry.commonName === 'Mystery'),
    ).toBe(false);
  });

  it('combines several selected classes', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.selectedClasses.set(new Set(['bird', 'reptile']));
    expect(
      component
        .filteredAnimals()
        .map((entry) => entry.id)
        .sort(),
    ).toEqual([2, 4, 6]);
  });

  it('applies a kinds-page class link and ignores unknown class values', async () => {
    const fixture = await setup(animals, { class: 'BIRD,unknown' });

    expect(fixture.componentInstance.selectedClasses()).toEqual(new Set(['bird']));
    expect(fixture.componentInstance.filteredAnimals().map((entry) => entry.commonName)).toEqual([
      'Shoebill',
      'Kiwi',
    ]);
  });

  it('clears the class selection with clear all', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    component.selectedClasses.set(new Set(['bird']));
    component.clearAll();
    expect(component.selectedClasses().size).toBe(0);
    expect(component.filteredAnimals().length).toBe(6);
  });
});
