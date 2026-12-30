import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AnimalEvolution } from './animal-evolution.model';
import { AnimalEvolutionService } from './animal-evolution.service';

const history: AnimalEvolution = {
  scientificName: 'Monodon monoceros',
  lead: 'Whales began as land animals.',
  dated: true,
  note: 'Not to scale.',
  stops: [],
  facts: [],
  uncertain: [],
  relatives: {
    title: 'Closest living relative',
    text: 'Beluga.',
    source: null,
    scientificNames: [],
  },
};

describe('AnimalEvolutionService', () => {
  let http: HttpTestingController;
  let service: AnimalEvolutionService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(AnimalEvolutionService);
  });

  afterEach(() => http.verify());

  it('shares the loaded evolution data between subscribers', () => {
    let first: AnimalEvolution[] | undefined;
    let second: AnimalEvolution | null | undefined;
    service.getAll().subscribe((value) => (first = value));
    service.getByScientificName('  MONODON MONOCEROS  ').subscribe((value) => (second = value));

    const request = http.expectOne('/evolution/evolution.json');
    expect(request.request.method).toBe('GET');
    request.flush([history]);

    expect(first).toEqual([history]);
    expect(second).toEqual(history);
  });

  it('returns null when no scientific name matches', () => {
    let result: AnimalEvolution | null | undefined;
    service.getByScientificName('Unknown animal').subscribe((value) => (result = value));

    http.expectOne('/evolution/evolution.json').flush([history]);

    expect(result).toBeNull();
  });

  it('clears a failed request so a later subscription can retry', () => {
    let errorStatus = 0;
    service.getAll().subscribe({ error: (error) => (errorStatus = error.status) });
    http
      .expectOne('/evolution/evolution.json')
      .flush('Unavailable', { status: 500, statusText: 'Server Error' });

    let result: AnimalEvolution[] | undefined;
    service.getAll().subscribe((value) => (result = value));
    http.expectOne('/evolution/evolution.json').flush([history]);

    expect(errorStatus).toBe(500);
    expect(result).toEqual([history]);
  });
});
