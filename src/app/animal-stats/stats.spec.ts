import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Stats } from './stats';
import { AnimalStats } from '../animal-model/animal-stats.model';
import { environment } from '../../environments/environment';

const sampleStats: AnimalStats = {
  totalAnimals: 18,
  animalsMissingRangeAreas: 2,
  byClass: { mammal: 9, fish: 2 },
  byIucnStatus: { 'least concern': 4, unknown: 5 },
  byHabitatType: { 'coral reef': 2, 'deep sea': 1, forest: 10, unknown: 7, urban: 4 },
};

describe('Stats', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [Stats],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
      localStorage.clear();
    }
  });

  it('has no stats before the API answers', () => {
    const component = TestBed.createComponent(Stats).componentInstance;
    expect(component.stats()).toBeUndefined();
    http.expectOne(`${environment.apiUrl}/stats`);
  });

  it('shows a message when the stats cannot be loaded', () => {
    const fixture = TestBed.createComponent(Stats);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('Loading...');

    http
      .expectOne(`${environment.apiUrl}/stats`)
      .flush('down', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    const message = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(message?.textContent?.trim()).toBe('Could not load the stats. Please try again later.');
  });

  it('loads the stats when it opens', () => {
    const component = TestBed.createComponent(Stats).componentInstance;
    http.expectOne(`${environment.apiUrl}/stats`).flush(sampleStats);
    expect(component.stats()).toEqual(sampleStats);
  });
});

describe('Stats page', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [Stats],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
      localStorage.clear();
    }
  });

  function render(stats: AnimalStats = sampleStats): HTMLElement {
    const fixture = TestBed.createComponent(Stats);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/stats`).flush(stats);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function card(page: HTMLElement, heading: string): HTMLElement {
    return Array.from(page.querySelectorAll<HTMLElement>('.breakdown-card')).find(
      (item) => item.querySelector('h3')?.textContent?.trim() === heading,
    )!;
  }

  function rows(page: HTMLElement, heading: string): HTMLElement[] {
    return Array.from(card(page, heading).querySelectorAll<HTMLElement>('.stat-row'));
  }

  function rowLabel(row: HTMLElement): string {
    return row.querySelector('.stat-label')?.textContent?.trim() ?? '';
  }

  function rowValue(row: HTMLElement, selector: string): string {
    return row.querySelector(selector)?.textContent?.trim() ?? '';
  }

  it('shows summary cards with both counts and no missing-range link', () => {
    const page = render();
    const summaries = Array.from(page.querySelectorAll<HTMLElement>('.summary-card'));
    expect(
      summaries.map((item) => item.querySelector('.summary-label')?.textContent?.trim()),
    ).toEqual(['Total animals', 'Animals without a game range']);
    expect(
      summaries.map((item) => item.querySelector('.summary-value')?.textContent?.trim()),
    ).toEqual(['18', '2']);
    expect(page.querySelector('.summary-card a')).toBeNull();
  });

  it('shows zero animals missing a game range', () => {
    const page = render({ ...sampleStats, animalsMissingRangeAreas: 0 });
    const missingRange = Array.from(page.querySelectorAll<HTMLElement>('.summary-card')).find(
      (item) => item.textContent?.includes('Animals without a game range'),
    );
    expect(missingRange?.querySelector('.summary-value')?.textContent?.trim()).toBe('0');
  });

  it('renders the three category cards in order and sorts rows by count descending', () => {
    const page = render();
    expect(
      Array.from(page.querySelectorAll('.breakdown-card h3')).map((heading) =>
        heading.textContent?.trim(),
      ),
    ).toEqual(['By class', 'By IUCN status', 'By habitat type']);
    expect(
      rows(page, 'By class').map((item) => `${rowLabel(item)}: ${rowValue(item, '.stat-count')}`),
    ).toEqual(['Mammal: 9', 'Fish: 2']);
  });

  it('sorts equal counts alphabetically by display label', () => {
    const page = render({
      ...sampleStats,
      byClass: { zebra: 2, fish: 3, unknown: 2, bird: 3 },
    });
    expect(
      rows(page, 'By class').map((item) => `${rowLabel(item)}: ${rowValue(item, '.stat-count')}`),
    ).toEqual(['Bird: 3', 'Fish: 3', 'Unknown: 2', 'zebra: 2']);
  });

  it('sets proportional bar widths and a visible minimum width for positive counts', () => {
    const page = render({
      ...sampleStats,
      byClass: { mammal: 100, fish: 1, invertebrate: 25 },
    });
    const widths = rows(page, 'By class').map(
      (item) => item.querySelector<HTMLElement>('.bar-fill')?.style.width,
    );
    expect(widths).toEqual(['100%', '25%', '6%']);
  });

  it('shows percentages rounded to whole values and uses less than one percent when needed', () => {
    const page = render({
      ...sampleStats,
      totalAnimals: 201,
      byClass: { bird: 81, fish: 1, mammal: 119 },
    });
    expect(
      rows(page, 'By class').map((item) => [rowLabel(item), rowValue(item, '.stat-percentage')]),
    ).toEqual([
      ['Mammal', '59%'],
      ['Bird', '40%'],
      ['Fish', '<1%'],
    ]);
  });

  it('shows the habitat note and uses total animals as the percentage denominator', () => {
    const page = render();
    expect(card(page, 'By habitat type').textContent).toContain(
      'An animal can have more than one habitat type.',
    );
    expect(
      rows(page, 'By habitat type').map((item) => [
        rowLabel(item),
        rowValue(item, '.stat-percentage'),
      ]),
    ).toEqual([
      ['Forest', '56%'],
      ['Unknown', '39%'],
      ['Urban', '22%'],
      ['Coral reef', '11%'],
      ['Deep sea', '6%'],
    ]);
  });

  it('shows zero percentages and empty bars when total animals is zero', () => {
    const page = render({
      ...sampleStats,
      totalAnimals: 0,
      byClass: { mammal: 9, fish: 1 },
    });
    expect(rows(page, 'By class').map((item) => rowValue(item, '.stat-percentage'))).toEqual([
      '0%',
      '0%',
    ]);
    expect(
      rows(page, 'By class').map(
        (item) => item.querySelector<HTMLElement>('.bar-fill')?.style.width,
      ),
    ).toEqual(['0%', '0%']);
  });

  it('uses IUCN data-status colors and mutes unknown, not-set, and empty keys', () => {
    const page = render({
      ...sampleStats,
      totalAnimals: 10,
      byClass: { mammal: 9, unknown: 1 },
      byIucnStatus: {
        endangered: 4,
        'data deficient': 2,
        'not evaluated': 1,
        'not set': 1,
        unknown: 1,
        '': 1,
      },
    });
    const statusRows = rows(page, 'By IUCN status');
    const endangered = statusRows.find((item) => rowLabel(item) === 'Endangered')!;
    expect(endangered.querySelector('.bar-fill')?.getAttribute('data-status')).toBe('endangered');
    expect(endangered.querySelector('.bar-fill')?.hasAttribute('data-muted')).toBe(false);
    expect(statusRows.map(rowLabel)).toContain('Not set');
    expect(statusRows.map(rowLabel)).not.toContain('Unknown');
    for (const mutedLabel of ['Not set', '']) {
      const bar = statusRows
        .find((item) => rowLabel(item) === mutedLabel)
        ?.querySelector('.bar-fill');
      expect(bar?.getAttribute('data-muted')).toBe('true');
    }
    for (const statusLabel of ['Data deficient', 'Not evaluated']) {
      const bar = statusRows
        .find((item) => rowLabel(item) === statusLabel)
        ?.querySelector('.bar-fill');
      expect(bar?.getAttribute('data-status')).toBe(statusLabel.toLowerCase());
    }
    expect(
      rows(page, 'By class')
        .find((item) => rowLabel(item) === 'Unknown')
        ?.querySelector('.bar-fill')
        ?.getAttribute('data-muted'),
    ).toBe('true');
    expect(
      rows(page, 'By habitat type')
        .find((item) => rowLabel(item) === 'Unknown')
        ?.querySelector('.bar-fill')
        ?.getAttribute('data-muted'),
    ).toBe('true');
  });

  it('keeps bars decorative and counts and percentages as readable text', () => {
    const page = render();
    const mammal = rows(page, 'By class')[0];
    expect(mammal.querySelector('.bar-track')?.getAttribute('aria-hidden')).toBe('true');
    expect(rowValue(mammal, '.stat-count')).toBe('9');
    expect(rowValue(mammal, '.stat-percentage')).toBe('50%');
  });

  it('preserves the loading message and does not render stats cards while loading', () => {
    const fixture = TestBed.createComponent(Stats);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/stats`);
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Loading...');
    expect(page.querySelector('.summary-grid')).toBeNull();
    expect(page.querySelector('.breakdown-grid')).toBeNull();
  });
});

describe('Stats page', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [Stats],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
      localStorage.clear();
    }
  });

  function render() {
    const fixture = TestBed.createComponent(Stats);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/stats`).flush(sampleStats);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const headings = () =>
      Array.from(page.querySelectorAll('h3')).map((h) => h.textContent?.trim());
    const labels = () =>
      Array.from(page.querySelectorAll('.summary-label')).map((label) => label.textContent?.trim());
    return { fixture, headings, labels };
  }

  it('shows the English labels by default', () => {
    const { headings, labels } = render();
    expect(labels()).toEqual(['Total animals', 'Animals without a game range']);
    expect(headings()).toEqual(['By class', 'By IUCN status', 'By habitat type']);
  });
});
