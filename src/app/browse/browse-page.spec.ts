import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { BrowsePage } from './browse-page';

function animal(id: number, patch: Partial<Animal> = {}): Animal {
  return {
    id,
    commonName: `Animal ${id}`,
    scientificName: null,
    taxonomicClass: null,
    habitatTypes: [],
    status: 'approved',
    ...patch,
  } as unknown as Animal;
}

describe('BrowsePage', () => {
  async function setup(
    browse: 'kinds' | 'habitats',
    catalogRequest: Observable<Animal[]> = of([]),
  ) {
    const publicAnimals = vi.fn(() => catalogRequest);
    TestBed.configureTestingModule({
      imports: [BrowsePage],
      providers: [
        provideRouter([]),
        { provide: AnimalCatalogService, useValue: { publicAnimals } },
      ],
    });
    const fixture = TestBed.createComponent(BrowsePage);
    fixture.componentRef.setInput('browse', browse);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement, publicAnimals };
  }

  it('lists kinds with counts and opens the filtered animal list', async () => {
    const { element } = await setup(
      'kinds',
      of([
        animal(1, { taxonomicClass: 'bird' }),
        animal(2, { taxonomicClass: 'mammal' }),
        animal(3, { taxonomicClass: 'bird' }),
      ]),
    );

    expect(element.querySelector('h1')?.textContent).toBe('Kinds');
    expect(element.querySelector('.browse-count')?.textContent?.trim()).toBe('2 kinds');
    const chips = Array.from(element.querySelectorAll<HTMLAnchorElement>('.pill'));
    expect(chips.map((chip) => chip.querySelector('span')?.textContent?.trim())).toEqual([
      'Bird',
      'Mammal',
    ]);
    expect(chips[0].getAttribute('href')).toBe('/animals?class=bird');
    expect(chips[0].querySelector('.chip-count')?.textContent).toBe('2');
    expect(element.querySelector('#kinds h2')).toBeNull();
    expect(element.querySelector('#kinds')?.getAttribute('aria-label')).toBe('Kinds');
    expect(element.querySelector('.browse-links a[href="/"]')?.textContent?.trim()).toBe(
      'Back to home',
    );
    expect(element.querySelector('.browse-links a[href="/animals"]')?.textContent?.trim()).toBe(
      'Browse all 3 animals',
    );
  });

  it('lists habitats with display labels and opens the filtered animal list', async () => {
    const { element } = await setup(
      'habitats',
      of([animal(1, { habitatTypes: ['urban', 'coral reef'] })]),
    );

    expect(element.querySelector('h1')?.textContent).toBe('Habitats');
    expect(element.querySelector('.browse-count')?.textContent?.trim()).toBe('2 habitats');
    const chips = Array.from(element.querySelectorAll<HTMLAnchorElement>('.pill'));
    expect(chips.map((chip) => chip.querySelector('span')?.textContent?.trim())).toEqual([
      'Coral reef',
      'Urban',
    ]);
    expect(chips[0].getAttribute('href')).toBe('/animals?habitat=coral%20reef');
  });

  it('shows an empty message when no kinds are listed', async () => {
    const { element } = await setup('kinds', of([animal(1)]));

    expect(element.querySelector('.browse-count')?.textContent?.trim()).toBe('0 kinds');
    expect(element.querySelector('.browse-empty')?.textContent).toContain('No kinds are listed');
    expect(element.querySelector('.pill')).toBeNull();
  });

  it('shows an empty message when no habitats are listed', async () => {
    const { element } = await setup('habitats', of([animal(1)]));

    expect(element.querySelector('h1')?.textContent).toBe('Habitats');
    expect(element.querySelector('.browse-count')?.textContent?.trim()).toBe('0 habitats');
    expect(element.querySelector('.browse-empty')?.textContent).toContain('No habitats are listed');
    expect(element.querySelector('.pill')).toBeNull();
  });

  it('announces loading until the catalog arrives', async () => {
    const request = new Subject<Animal[]>();
    const publicAnimals = vi.fn(() => request.asObservable());
    TestBed.configureTestingModule({
      imports: [BrowsePage],
      providers: [
        provideRouter([]),
        { provide: AnimalCatalogService, useValue: { publicAnimals } },
      ],
    });
    const fixture = TestBed.createComponent(BrowsePage);
    fixture.componentRef.setInput('browse', 'kinds');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.browse-state[aria-busy="true"]')?.textContent).toContain(
      'Loading...',
    );
    expect(element.querySelector('.pill')).toBeNull();

    request.next([animal(1, { taxonomicClass: 'bird' })]);
    request.complete();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelector('.browse-state[aria-busy="true"]')).toBeNull();
    expect(element.querySelector('.pill')?.getAttribute('href')).toBe('/animals?class=bird');
  });

  it('omits pending and rejected animals from public kind counts', async () => {
    const { element } = await setup(
      'kinds',
      of([
        animal(1, { taxonomicClass: 'bird' }),
        animal(2, { taxonomicClass: 'mammal', status: 'pending' }),
        animal(3, { taxonomicClass: 'fish', status: 'rejected' }),
      ]),
    );

    expect(element.querySelector('.browse-count')?.textContent?.trim()).toBe('1 kind');
    expect(
      Array.from(element.querySelectorAll('.pill span:first-child')).map((span) =>
        span.textContent?.trim(),
      ),
    ).toEqual(['Bird']);
  });

  it('omits pending and rejected animals from public habitat counts', async () => {
    const { element } = await setup(
      'habitats',
      of([
        animal(1, { habitatTypes: ['forest'] }),
        animal(2, { habitatTypes: ['urban'], status: 'pending' }),
        animal(3, { habitatTypes: ['ocean'], status: 'rejected' }),
      ]),
    );

    expect(element.querySelector('h1')?.textContent).toBe('Habitats');
    expect(element.querySelector('.browse-count')?.textContent?.trim()).toBe('1 habitat');
    expect(
      Array.from(element.querySelectorAll('.pill span:first-child')).map((span) =>
        span.textContent?.trim(),
      ),
    ).toEqual(['Forest']);
    expect(element.querySelector<HTMLAnchorElement>('.pill')?.getAttribute('href')).toBe(
      '/animals?habitat=forest',
    );
  });

  it.each([
    ['kinds', { taxonomicClass: 'fish' } as Partial<Animal>, '/animals?class=fish'],
    ['habitats', { habitatTypes: ['wetland'] } as Partial<Animal>, '/animals?habitat=wetland'],
  ] as const)('retries the %s page after a catalog error', async (browse, patch, href) => {
    const publicAnimals = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValueOnce(of([animal(1, patch)]));
    TestBed.configureTestingModule({
      imports: [BrowsePage],
      providers: [
        provideRouter([]),
        { provide: AnimalCatalogService, useValue: { publicAnimals } },
      ],
    });
    const fixture = TestBed.createComponent(BrowsePage);
    fixture.componentRef.setInput('browse', browse);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not load the animals.',
    );
    element.querySelector<HTMLButtonElement>('.browse-state button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(publicAnimals).toHaveBeenCalledTimes(2);
    expect(element.querySelector('.pill')?.getAttribute('href')).toBe(href);
  });
});
