import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { provideLockedAdmin } from './animals-list-test-support';
import { AnimalsList } from './animals-list';
import { SearchService } from './search.service';

function animal(id: number, commonName: string, patch: Partial<Animal> = {}): Animal {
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
    habitatTypes: [],
    rangeRegion: null,
    rangeAreas: [],
    dangerLevel: null,
    activityPattern: null,
    skittishness: null,
    handlingOk: null,
    rangeKind: null,
    profile: null,
    thumbnailUrl: null,
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
    ...patch,
  } as unknown as Animal;
}

const animals = [
  animal(1, 'Okapi', {
    scientificName: 'Okapia johnstoni',
    family: 'Giraffidae',
    habitatTypes: ['forest'],
    rangeRegion: 'Congo basin, Africa',
    rangeAreas: ['africa'],
  }),
  animal(2, 'Shoebill', {
    family: 'Balaenicipitidae',
    taxonomicClass: 'bird',
    habitatTypes: ['wetland'],
    rangeAreas: ['africa'],
    profile: 'It swallows prey with a shoe-shaped bill.',
  }),
  animal(3, 'Tiger', {
    family: 'Felidae',
    habitatTypes: ['grassland'],
    rangeRegion: 'Asia',
    rangeAreas: ['asia'],
  }),
  animal(4, 'Forest gecko', {
    taxonomicClass: 'reptile',
    habitatTypes: ['desert'],
    rangeAreas: ['asia'],
  }),
  animal(5, 'City fox', {
    habitatTypes: ['coral reef'],
    rangeAreas: ['europe'],
  }),
];

describe('AnimalsList search', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function setup(params: Record<string, string> = {}) {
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
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(animals)) } },
        { provide: SearchService, useValue: { getTop: vi.fn(() => of([])), record: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function names(list: AnimalsList): string[] {
    return list.sortedAnimals().map((entry) => entry.commonName);
  }

  function renderedNames(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll('.card-name')).map((node) => node.textContent!.trim());
  }

  it('filters the list by family and scientific name', async () => {
    const fixture = await setup();
    const list = fixture.componentInstance;

    list.query.set('Giraffidae');
    fixture.detectChanges();
    expect(names(list)).toEqual(['Okapi']);
    expect(renderedNames(fixture.nativeElement as HTMLElement)).toEqual(['Okapi']);

    list.query.set('johnstoni');
    fixture.detectChanges();
    expect(names(list)).toEqual(['Okapi']);
  });

  it('filters the list by profile text', async () => {
    const fixture = await setup();
    const list = fixture.componentInstance;

    list.query.set('shoe-shaped');
    fixture.detectChanges();

    expect(names(list)).toEqual(['Shoebill']);
    expect(renderedNames(fixture.nativeElement as HTMLElement)).toEqual(['Shoebill']);
  });

  it('filters the list by habitat label and range area', async () => {
    const fixture = await setup();
    const list = fixture.componentInstance;

    list.query.set('coral reef');
    fixture.detectChanges();
    expect(names(list)).toEqual(['City fox']);

    list.query.set('Africa');
    fixture.detectChanges();
    expect(names(list)).toEqual(['Okapi', 'Shoebill']);
  });

  it('ranks a name match ahead of a habitat-only match', async () => {
    const fixture = await setup();
    const list = fixture.componentInstance;

    list.query.set('forest');
    fixture.detectChanges();

    expect(names(list)).toEqual(['Forest gecko', 'Okapi']);
    expect(renderedNames(fixture.nativeElement as HTMLElement)).toEqual(['Forest gecko', 'Okapi']);
  });

  it('applies a shared family search link to the visible list', async () => {
    const fixture = await setup({ q: 'Giraffidae' });

    expect(fixture.componentInstance.query()).toBe('Giraffidae');
    expect(names(fixture.componentInstance)).toEqual(['Okapi']);
    expect(renderedNames(fixture.nativeElement as HTMLElement)).toEqual(['Okapi']);
  });
});
