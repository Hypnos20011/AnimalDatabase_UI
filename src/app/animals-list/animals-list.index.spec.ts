import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalListState } from './animal-list-state';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';

function animal(id: number, commonName: string, extra: Partial<Animal> = {}): Animal {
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
    dangerLevel: null,
    activityPattern: null,
    skittishness: null,
    handlingOk: null,
    rangeKind: null,
    profile: null,
    thumbnailUrl: null,
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
    ...extra,
  } as unknown as Animal;
}

const animals = [
  animal(1, 'Aardvark', { iucnStatus: 'Least Concern', family: 'Orycteropodidae' }),
  animal(2, 'Okapi', {
    iucnStatus: 'Endangered',
    family: 'Giraffidae',
    habitat: 'Dense tropical rainforest',
    habitatTypes: ['forest'],
  }),
  animal(3, 'Tiger', { iucnStatus: 'unknown' }),
];

describe('AnimalsList index', () => {
  let record: ReturnType<typeof vi.fn>;

  beforeEach(() => localStorage.clear());

  async function render() {
    record = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([{ path: 'animals/:id', children: [] }]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(animals)) } },
        { provide: SearchService, useValue: { getTop: vi.fn(() => of([])), record } },
      ],
    });
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const tiles = () => Array.from(element.querySelectorAll<HTMLElement>('.list-tile'));
    return { fixture, element, tiles };
  }

  it('renders animal cards that link to the detail page', async () => {
    const { tiles } = await render();
    const links = tiles().map((tile) => tile.querySelector<HTMLAnchorElement>('a.animal-card')!);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/animals/1',
      '/animals/2',
      '/animals/3',
    ]);
    expect(tiles().map((tile) => tile.querySelector('.card-name')!.textContent!.trim())).toEqual([
      'Aardvark',
      'Okapi',
      'Tiger',
    ]);
  });

  it('always renders the card grid without view or card action controls', async () => {
    const { element, tiles } = await render();

    expect(element.querySelector('.list-view-toggle')).toBeNull();
    expect(element.querySelector('.list-compact')).toBeNull();
    expect(tiles()).toHaveLength(3);
    for (const tile of tiles()) {
      expect(tile.querySelector('a.animal-card')).not.toBeNull();
      expect(tile.querySelectorAll('button')).toHaveLength(0);
    }
  });

  it('shows translated recognized status labels and omits invalid statuses', async () => {
    const { tiles } = await render();
    const badges = tiles()
      .map((tile) => tile.querySelector('.card-badge')?.textContent?.trim())
      .filter((badge): badge is string => !!badge);
    expect(badges).toEqual(['Least concern', 'Endangered']);
    expect(tiles()[2].querySelector('.card-badge')).toBeNull();
  });

  it('records the search when a row is opened', async () => {
    const { tiles, fixture } = await render();
    tiles()[1].querySelector<HTMLAnchorElement>('a.animal-card')!.click();
    await fixture.whenStable();
    expect(record).toHaveBeenCalledWith('', 2);
  });

  it('shows the count in the header', async () => {
    const { element } = await render();
    expect(element.querySelector('.list-count')!.textContent!.trim()).toBe('3 animals');
  });

  it('shares the visible animals as the random pool', async () => {
    await render();
    expect(TestBed.inject(AnimalListState).randomPool()).toEqual([1, 2, 3]);
  });
});
