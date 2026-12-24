import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { Compare, parseIds } from './compare';
import { COMPARE_STORAGE, CompareService } from './compare.service';
import { AnimalService } from '../shared/animal.service';
import { Animal } from '../animal-model/animal.model';
import { AdminKeyService } from '../admin/admin-key.service';

function animal(id: number, commonName: string, extra: Partial<Animal> = {}): Animal {
  return {
    id,
    commonName,
    scientificName: null,
    family: null,
    taxonomicClass: 'mammal',
    lengthMmMin: null,
    lengthMmMax: null,
    wingspanMmMin: null,
    wingspanMmMax: null,
    legSpanMmMin: null,
    legSpanMmMax: null,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    iucnStatus: null,
    iucnTaxonId: null,
    habitat: null,
    habitatTypes: [],
    rangeRegion: null,
    dangerLevel: null,
    activityPattern: null,
    skittishness: null,
    handlingOk: null,
    rangeKind: null,
    profile: null,
    sourceUrl: null,
    thumbnailUrl: null,
    thumbnail: null,
    createdAt: '2026-10-08T10:00:00',
    updatedAt: '2026-10-08T10:00:00',
    status: 'approved',
    submittedBy: 'admin',
    reviewedAt: null,
    reviewNote: null,
    ...extra,
  };
}

const okapi = animal(1, 'Okapi', {
  scientificName: 'Okapia johnstoni',
  family: 'Giraffidae',
  habitatTypes: ['forest'],
  habitat: 'Rainforest',
  rangeRegion: 'DR Congo',
  lengthMmMin: 1900,
  lengthMmMax: 2500,
  weightGramsMin: 200000,
  weightGramsMax: 350000,
  lifespanMonthsMin: 240,
  lifespanMonthsMax: 360,
  iucnStatus: 'endangered',
  profile: 'A forest giraffe. Fun fact: It cleans its ears with its tongue.',
});

const axolotl = animal(2, 'Axolotl', {
  scientificName: 'Ambystoma mexicanum',
  taxonomicClass: 'amphibian',
  habitatTypes: ['freshwater'],
  rangeRegion: 'Mexico',
  lifespanMonthsMax: 180,
  iucnStatus: 'critically endangered',
  profile: 'A salamander that keeps its larval features.',
});

const byId = new Map([okapi, axolotl, animal(3, 'Tapir')].map((a) => [a.id, a]));

describe('Compare', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });
  afterEach(() => localStorage.clear());

  function seed(...items: { id: number; commonName: string }[]) {
    localStorage.setItem(COMPARE_STORAGE, JSON.stringify(items));
  }

  async function setup(url = '/compare', getById = vi.fn((id: number) => of(byId.get(id)!))) {
    const key = signal<string | null>(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'compare', component: Compare }], withComponentInputBinding()),
        { provide: AnimalService, useValue: { getById } },
        { provide: AdminKeyService, useValue: { key } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, Compare);
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
    const element = harness.routeNativeElement as HTMLElement;
    const heads = () =>
      Array.from(element.querySelectorAll('.animal-name')).map((el) => el.textContent!.trim());
    const row = (key: string) =>
      Array.from(element.querySelectorAll(`tr[data-row="${key}"] td`)).map((el) =>
        el.textContent!.replace(/\s+/g, ' ').trim(),
      );
    const button = (cls: string) => element.querySelector<HTMLButtonElement>(`button.${cls}`)!;
    const refresh = async () => {
      harness.detectChanges();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    return {
      harness,
      element,
      heads,
      row,
      button,
      refresh,
      getById,
      compare: TestBed.inject(CompareService),
      router: TestBed.inject(Router),
      key,
    };
  }

  it('asks for two animals when nothing is picked', async () => {
    const { element, getById } = await setup();

    expect(element.querySelector('.state-message')!.textContent).toContain('Pick two animals');
    expect(element.querySelector('a.browse')!.getAttribute('href')).toBe('/animals');
    expect(element.querySelector('table')).toBeNull();
    expect(getById).not.toHaveBeenCalled();
  });

  it('asks for one more animal when one is picked', async () => {
    seed({ id: 1, commonName: 'Okapi' });
    const { element, button } = await setup();

    expect(element.querySelector('.state-message')!.textContent).toContain(
      'Pick one more animal to compare with Okapi.',
    );
    expect(button('swap')).toBeNull();
    expect(button('clear')).not.toBeNull();
  });

  it('shows both animals side by side', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const { element, heads, row } = await setup();

    expect(heads()).toEqual(['Okapi', 'Axolotl']);
    expect(element.querySelector('a.animal-name')!.getAttribute('href')).toBe('/animals/1');
    expect(row('scientificName')).toEqual(['Okapia johnstoni', 'Ambystoma mexicanum']);
    expect(row('class')).toEqual(['Mammal', 'Amphibian']);
    expect(row('habitatTypes')).toEqual(['Forest', 'Freshwater']);
    expect(element.querySelector('tr[data-row="habitat"]')).toBeNull();
    expect(element.querySelector('tr[data-row="habitatTypes"] th')?.textContent?.trim()).toBe(
      'Habitat',
    );
    expect(row('range')).toEqual(['DR Congo', 'Mexico']);
    expect(element.querySelector('tr[data-row="range"] th')?.classList).not.toContain(
      'visually-hidden',
    );
    expect(row('length')).toEqual(['1.9–2.5 m', '—']);
    expect(element.querySelector('tr[data-row="height"] th')?.textContent?.trim()).toBe('Height');
    expect(row('weight')).toEqual(['200–350 kg', '—']);
    expect(row('lifespan')).toEqual(['20–30 years', 'up to 15 years']);
    expect(row('iucn')).toEqual(['Endangered', 'Critically endangered']);
    expect(element.querySelector('tr[data-row="type"]')).toBeNull();
    const emptyLengthCell = element.querySelector<HTMLTableCellElement>(
      'tr[data-row="length"] td:last-of-type',
    )!;
    expect(emptyLengthCell.getAttribute('aria-label')).toBe('Not filled in');
    expect(emptyLengthCell.classList).toContain('is-muted');
    expect(row('highlight')).toEqual([
      'Did you know? It cleans its ears with its tongue.',
      'Profile A salamander that keeps its larval features.',
    ]);
  });

  it('prefixes typed ranges and hides the repeated row label accessibly', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) =>
      of(
        id === 1
          ? {
              ...okapi,
              rangeKind: 'foundIn' as const,
              dangerLevel: 'Dangerous' as const,
              activityPattern: 'Nocturnal' as const,
              skittishness: 'High' as const,
              handlingOk: false,
            }
          : {
              ...axolotl,
              rangeKind: 'endemicTo' as const,
              dangerLevel: 'Harmless' as const,
              activityPattern: 'Diurnal' as const,
              skittishness: 'Low' as const,
              handlingOk: true,
            },
      ),
    );
    const { element, row } = await setup('/compare', getById);

    expect(row('range')).toEqual(['Found in DR Congo', 'Endemic to Mexico']);
    expect(element.querySelector('tr[data-row="range"] th')?.textContent?.trim()).toBe(
      'Range / region',
    );
    expect(element.querySelector('tr[data-row="range"] th')?.classList).toContain(
      'visually-hidden',
    );
    expect(element.querySelector('table')?.textContent).not.toMatch(
      /Dangerous|Nocturnal|Skittishness|Gentle handling/u,
    );
  });

  it('keeps plain text for legacy ranges in a comparison with typed ranges', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) =>
      of(id === 1 ? { ...okapi, rangeKind: 'foundIn' as const } : { ...axolotl, rangeKind: null }),
    );
    const { row } = await setup('/compare', getById);

    expect(row('range')).toEqual(['Found in DR Congo', 'Mexico']);
  });

  it('shows habitat types in stored order and unknown for an empty list', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) =>
      of(
        id === 1
          ? { ...okapi, habitatTypes: ['ocean', 'forest'] }
          : { ...axolotl, habitatTypes: [] },
      ),
    );
    const { element, row } = await setup('/compare', getById);

    expect(element.querySelector('tr[data-row="habitatTypes"] th')?.textContent?.trim()).toBe(
      'Habitat',
    );
    expect(row('habitatTypes')).toEqual(['Ocean, Forest', 'Unknown']);
  });

  it('shows a wingspan row with a formatted range and an empty value', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const legacy: Partial<Animal> = { ...axolotl };
    delete legacy.wingspanMmMin;
    delete legacy.wingspanMmMax;
    const getById = vi.fn((id: number) =>
      of(id === 1 ? { ...okapi, wingspanMmMin: 2250, wingspanMmMax: 2870 } : (legacy as Animal)),
    );
    const { element, row } = await setup('/compare', getById);

    expect(element.querySelector('tr[data-row="wingspan"] th')?.textContent?.trim()).toBe(
      'Wingspan',
    );
    expect(row('wingspan')).toEqual(['2.25–2.87 m', 'Not applicable']);
  });

  it('shows Unknown only for measurements marked in unknownFacts', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) =>
      of(
        id === 1
          ? { ...okapi, iucnStatus: 'unknown' }
          : { ...axolotl, unknownFacts: ['length', 'wingspan'] },
      ),
    );
    const { row } = await setup('/compare', getById);

    expect(row('length')).toEqual(['1.9–2.5 m', 'Unknown']);
    expect(row('wingspan')).toEqual([]);
    expect(row('iucn')).toEqual(['—', 'Critically endangered']);
  });

  it('marks class-hidden measurements as not applicable in compare', async () => {
    seed({ id: 1, commonName: 'Shoebill' }, { id: 2, commonName: 'Plumed basilisk' });
    const shoebill: Animal = {
      ...okapi,
      commonName: 'Shoebill',
      taxonomicClass: 'bird',
      heightMmMin: 700,
      heightMmMax: 900,
      unknownFacts: ['wingspan'],
    };
    const basilisk: Animal = {
      ...axolotl,
      commonName: 'Plumed basilisk',
      taxonomicClass: 'reptile',
      heightMmMin: 500,
      heightMmMax: 700,
      unknownFacts: ['wingspan'],
    };
    const getById = vi.fn((id: number) => of(id === 1 ? shoebill : basilisk));
    const { element, row } = await setup('/compare', getById);

    expect(row('wingspan')).toEqual(['Unknown', 'Not applicable']);
    expect(element.querySelector('tr[data-row="height"] th')?.textContent?.trim()).toBe('Height');
  });

  it('shows the wingspan row when only the second animal has a maximum', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) =>
      of(id === 1 ? okapi : { ...axolotl, wingspanMmMax: 1500 }),
    );
    const { row } = await setup('/compare', getById);

    expect(row('wingspan')).toEqual(['Not applicable', 'up to 1.5 m']);
  });

  it('shows the wingspan row when a minimum is zero', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) => of(id === 1 ? { ...okapi, wingspanMmMin: 0 } : axolotl));
    const { row } = await setup('/compare', getById);

    expect(row('wingspan')).toEqual(['at least 0 mm', 'Not applicable']);
  });

  it('hides the wingspan row when both animals have null values', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const { element } = await setup();

    expect(element.querySelector('tr[data-row="wingspan"]')).toBeNull();
  });

  it('hides the wingspan row for missing legacy fields and null values', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const legacy: Partial<Animal> = { ...okapi };
    delete legacy.wingspanMmMin;
    delete legacy.wingspanMmMax;
    const getById = vi.fn((id: number) => of(id === 1 ? (legacy as Animal) : axolotl));
    const { element } = await setup('/compare', getById);

    expect(element.querySelector('tr[data-row="wingspan"]')).toBeNull();
  });

  it('shows a leg span row with an empty value for the other animal', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const legacy: Partial<Animal> = { ...axolotl };
    delete legacy.legSpanMmMin;
    delete legacy.legSpanMmMax;
    const getById = vi.fn((id: number) =>
      of(id === 1 ? { ...okapi, legSpanMmMax: 300 } : (legacy as Animal)),
    );
    const { element, row } = await setup('/compare', getById);

    expect(element.querySelector('tr[data-row="legSpan"] th')?.textContent?.trim()).toBe(
      'Leg span',
    );
    expect(row('legSpan')).toEqual(['up to 30 cm', 'Not applicable']);
  });

  it('hides the leg span row when neither animal has a value', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const { element } = await setup();

    expect(element.querySelector('tr[data-row="legSpan"]')).toBeNull();
  });

  it('shows thumbnails contained in a transparent 3:2 frame', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) =>
      of(
        id === 1
          ? animal(1, 'Okapi', { thumbnailUrl: 'https://example.com/okapi.jpg' })
          : animal(2, 'Axolotl', { thumbnailUrl: 'https://example.com/axolotl.jpg' }),
      ),
    );
    const { element } = await setup('/compare', getById);

    const frame = element.querySelector<HTMLElement>('.thumb')!;
    const image = element.querySelector<HTMLImageElement>('.thumb img')!;

    expect(getComputedStyle(frame).aspectRatio).toBe('3 / 2');
    expect(getComputedStyle(image).objectFit).toBe('contain');
    expect(getComputedStyle(frame).backgroundColor).toBe('rgba(0, 0, 0, 0)');
  });

  it('falls back from a failed self-hosted compare photo before hiding it', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) =>
      of(
        id === 1
          ? animal(1, 'Okapi', {
              thumbnailUrl: 'https://example.com/okapi.jpg',
              thumbnail: {
                src: '/media/okapi.webp',
                srcset: '/media/okapi.webp 1x',
                width: 800,
                height: 600,
              },
            })
          : animal(2, 'Axolotl', { thumbnailUrl: 'https://example.com/axolotl.jpg' }),
      ),
    );
    const { harness, element } = await setup('/compare', getById);
    const thumb = () => element.querySelector<HTMLElement>('.thumb')!;
    const image = () => thumb().querySelector('img')!;

    expect(image().getAttribute('src')).toBe('/media/okapi.webp');
    image().dispatchEvent(new Event('error'));
    harness.detectChanges();
    expect(image().getAttribute('src')).toBe('https://example.com/okapi.jpg');
    image().dispatchEvent(new Event('error'));
    harness.detectChanges();
    expect(thumb().querySelector('img')).toBeNull();
    expect(thumb().querySelector('app-no-photo-placeholder')).not.toBeNull();
  });

  it('shows the silhouette in missing and failed compare thumbnails', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) =>
      of(
        id === 1
          ? animal(1, 'Okapi', { thumbnailUrl: 'https://example.com/okapi.jpg' })
          : animal(2, 'Axolotl', { thumbnailUrl: null }),
      ),
    );
    const { harness, element } = await setup('/compare', getById);
    const frames = () => element.querySelectorAll<HTMLElement>('.thumb');

    expect(frames()).toHaveLength(2);
    expect(frames()[1].querySelector('app-no-photo-placeholder')).not.toBeNull();
    frames()[0].querySelector('img')!.dispatchEvent(new Event('error'));
    harness.detectChanges();
    expect(frames()[0].querySelector('img')).toBeNull();
    expect(frames()[0].querySelector('app-no-photo-placeholder')).not.toBeNull();
  });

  it('ignores a stale pair that finishes after the selection changes', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const requests: { id: number; subject: Subject<Animal> }[] = [];
    const getById = vi.fn((id: number) => {
      const subject = new Subject<Animal>();
      requests.push({ id, subject });
      return subject;
    });
    const { heads, compare, refresh } = await setup('/compare', getById);

    expect(requests.map((request) => request.id)).toEqual([1, 2]);
    compare.set([
      { id: 2, commonName: 'Axolotl' },
      { id: 3, commonName: 'Tapir' },
    ]);
    await refresh();
    expect(requests.map((request) => request.id)).toEqual([1, 2, 2, 3]);

    requests[0].subject.next(okapi);
    requests[0].subject.complete();
    requests[1].subject.next(axolotl);
    requests[1].subject.complete();
    await refresh();

    expect(heads()).toEqual([]);

    requests[2].subject.next(axolotl);
    requests[2].subject.complete();
    requests[3].subject.next(byId.get(3)!);
    requests[3].subject.complete();
    await refresh();

    expect(heads()).toEqual(['Axolotl', 'Tapir']);
  });

  it('reloads on key changes and removes an animal that becomes unavailable', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    let restricted = false;
    const getById = vi.fn((id: number) =>
      restricted && id === 1
        ? throwError(() => new HttpErrorResponse({ status: 404 }))
        : of(byId.get(id)!),
    );
    const { key, refresh, compare } = await setup('/compare', getById);
    expect(getById).toHaveBeenCalledTimes(2);

    restricted = true;
    key.set('test-key');
    await refresh();

    expect(getById).toHaveBeenCalledTimes(4);
    expect(compare.ids()).toEqual([2]);
  });

  it('marks rows where both animals match', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 3, commonName: 'Tapir' });
    const { element } = await setup();

    expect(element.querySelector('tr[data-row="class"]')!.classList).toContain('is-same');
    expect(element.querySelector('tr[data-row="habitatTypes"]')!.classList).not.toContain(
      'is-same',
    );
  });

  it('does not mark matching Unknown or empty values as the same', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) =>
      of(
        id === 1
          ? { ...okapi, family: null, lengthMmMin: null, lengthMmMax: null, unknownFacts: ['length'] }
          : {
              ...axolotl,
              family: '  ',
              lengthMmMin: null,
              lengthMmMax: null,
              unknownFacts: ['length'],
            },
      ),
    );
    const { element, row } = await setup('/compare', getById);

    expect(row('family')).toEqual(['Unknown', 'Unknown']);
    expect(row('length')).toEqual(['Unknown', 'Unknown']);
    expect(element.querySelector('tr[data-row="family"]')!.classList).not.toContain('is-same');
    expect(element.querySelector('tr[data-row="length"]')!.classList).not.toContain('is-same');
    expect(element.querySelector('tr[data-row="class"]')!.classList).not.toContain('is-same');
  });

  it('formats canonical measurements as English ranges', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const small = animal(1, 'Okapi', {
      lengthMmMin: 1.25,
      lengthMmMax: 2.5,
      heightMmMin: null,
      heightMmMax: 25,
      weightGramsMin: 0.5,
      weightGramsMax: null,
      lifespanMonthsMin: 1,
      lifespanMonthsMax: 1,
    });
    const getById = vi.fn((id: number) => of(id === 1 ? small : axolotl));
    const { row, refresh } = await setup('/compare', getById);

    expect(row('length')).toEqual(['1.25–2.5 mm', '—']);
    expect(row('height')).toEqual(['up to 2.5 cm', '—']);
    expect(row('weight')).toEqual(['at least 0.5 g', '—']);
    expect(row('lifespan')).toEqual(['1 month', 'up to 15 years']);
  });

  it('swaps the sides without loading again', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const { heads, button, refresh, getById, compare } = await setup();
    getById.mockClear();

    button('swap').click();
    await refresh();

    expect(heads()).toEqual(['Axolotl', 'Okapi']);
    expect(compare.ids()).toEqual([2, 1]);
    expect(getById).not.toHaveBeenCalled();
  });

  it('removes one animal and clears all', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const { element, button, refresh, compare } = await setup();

    const remove = element.querySelector<HTMLButtonElement>('th.animal-head button.remove')!;
    expect(remove.getAttribute('aria-label')).toBe('Remove Okapi from compare');
    remove.click();
    await refresh();

    expect(compare.ids()).toEqual([2]);
    expect(element.querySelector('.state-message')!.textContent).toContain('Axolotl');

    button('clear').click();
    await refresh();

    expect(compare.selection()).toEqual([]);
    expect(element.querySelector('.compare-controls')).toBeNull();
  });

  it('keeps the URL in sync with the selection', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const { button, refresh, router } = await setup();

    expect(router.url).toBe('/compare?ids=1,2');

    button('swap').click();
    await refresh();
    expect(router.url).toBe('/compare?ids=2,1');

    button('clear').click();
    await refresh();
    expect(router.url).toBe('/compare');
  });

  it('opens a shared link with two ids', async () => {
    seed({ id: 3, commonName: 'Tapir' });
    const { heads, compare } = await setup('/compare?ids=2,1');

    expect(heads()).toEqual(['Axolotl', 'Okapi']);
    expect(compare.selection()).toEqual([
      { id: 2, commonName: 'Axolotl' },
      { id: 1, commonName: 'Okapi' },
    ]);
  });

  it('keeps only the first two ids from a shared compare link', async () => {
    const { heads, compare, getById } = await setup('/compare?ids=1,2,3');

    expect(heads()).toEqual(['Okapi', 'Axolotl']);
    expect(compare.ids()).toEqual([1, 2]);
    expect(getById).toHaveBeenCalledTimes(2);
    expect(getById).not.toHaveBeenCalledWith(3);
  });

  it('drops an animal that no longer exists', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 9, commonName: 'Ghost' });
    const getById = vi.fn((id: number) =>
      id === 9 ? throwError(() => new HttpErrorResponse({ status: 404 })) : of(byId.get(id)!),
    );
    const { element, compare } = await setup('/compare', getById);

    expect(compare.ids()).toEqual([1]);
    expect(element.querySelector('.state-message')!.textContent).toContain('Okapi');
  });

  it('shows an error when the API is down', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn(() => throwError(() => new HttpErrorResponse({ status: 500 })));
    const { element, compare } = await setup('/compare', getById);

    expect(element.querySelector('[role="alert"]')!.textContent).toContain('Could not load');
    expect(compare.ids()).toEqual([1, 2]);
  });

  it('shows an error when one compare animal fails without a 404', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const getById = vi.fn((id: number) =>
      id === 2 ? throwError(() => new HttpErrorResponse({ status: 500 })) : of(byId.get(id)!),
    );
    const { element, compare, heads } = await setup('/compare', getById);

    expect(element.querySelector('[role="alert"]')!.textContent).toContain('Could not load');
    expect(heads()).toEqual([]);
    expect(compare.ids()).toEqual([1, 2]);
  });

  it('drops a missing animal even when the other compare request fails', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 9, commonName: 'Ghost' });
    const getById = vi.fn((id: number) =>
      id === 9
        ? throwError(() => new HttpErrorResponse({ status: 404 }))
        : throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    const { compare } = await setup('/compare', getById);

    expect(compare.ids()).toEqual([1]);
  });

  it('uses English comparison headings and controls', async () => {
    seed({ id: 1, commonName: 'Okapi' }, { id: 2, commonName: 'Axolotl' });
    const { element, button } = await setup();

    expect(element.querySelector('h2')!.textContent).toBe('Compare animals');
    expect(button('swap').textContent!.trim()).toBe('Swap sides');
  });
});

describe('parseIds', () => {
  it('reads up to two unique positive ids', () => {
    expect(parseIds('3,7')).toEqual([3, 7]);
    expect(parseIds('3, 3, 7, 9')).toEqual([3, 7]);
    expect(parseIds('x,-1,2')).toEqual([2]);
    expect(parseIds('0,1.5,4')).toEqual([4]);
    expect(parseIds('')).toEqual([]);
    expect(parseIds(undefined)).toEqual([]);
  });
});
