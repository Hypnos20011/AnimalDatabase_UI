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
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Loading...');

    http
      .expectOne(`${environment.apiUrl}/stats`)
      .flush('down', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    const message = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(message?.textContent).toContain('Could not load the stats');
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

  function render(stats?: AnimalStats): HTMLElement {
    const fixture = TestBed.createComponent(Stats);
    fixture.detectChanges();
    const request = http.expectOne(`${environment.apiUrl}/stats`);
    if (stats) {
      request.flush(stats);
      fixture.detectChanges();
    }
    return fixture.nativeElement as HTMLElement;
  }

  function lists(page: HTMLElement): string[][] {
    return Array.from(page.querySelectorAll('ul')).map((list) =>
      Array.from(list.querySelectorAll('li')).map((item) => item.textContent?.trim() ?? ''),
    );
  }

  it('shows only a loading message while loading', () => {
    const page = render();
    expect(page.querySelectorAll('ul').length).toBe(0);
    expect(page.textContent).toContain('Loading...');
  });

  it('shows the total and animals missing game range count', () => {
    const text = render(sampleStats).textContent ?? '';
    expect(text).toContain('Total animals: 18');
    expect(text).toContain('Animals without a game range: 2');
    expect(text).not.toContain('Domesticated');
  });

  it('lists every class with its count', () => {
    expect(lists(render(sampleStats))[0]).toEqual(['Fish: 2', 'Mammal: 9']);
  });

  it('lists every IUCN status with its count', () => {
    expect(lists(render(sampleStats))[1]).toEqual(['Least concern: 4']);
  });

  it('lists every habitat type with its count under its own heading', () => {
    const page = render(sampleStats);
    const headings = Array.from(page.querySelectorAll('h3')).map((h) => h.textContent?.trim());
    expect(headings[2]).toBe('By habitat type');
    expect(lists(page)[2]).toEqual([
      'Coral reef: 2',
      'Deep sea: 1',
      'Forest: 10',
      'Unknown: 7',
      'Urban: 4',
    ]);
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
    const counts = () => Array.from(page.querySelectorAll('p')).map((p) => p.textContent?.trim());
    return { fixture, headings, counts };
  }

  it('shows the English labels by default', () => {
    const { headings, counts } = render();
    expect(counts()).toEqual(['Total animals: 18', 'Animals without a game range: 2']);
    expect(headings()).toEqual(['By class', 'By IUCN status', 'By habitat type']);
  });
});
