import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SearchService } from './search.service';
import { environment } from '../../environments/environment';

describe('SearchService.record', () => {
  let service: SearchService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SearchService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts the query text and opened animal id', () => {
    service.record('okapi', 12).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/searches`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ queryText: 'okapi', animalId: 12 });
    request.flush(null);
  });

  it('still posts when the visitor opened an animal without typing a query', () => {
    service.record('', 7).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/searches`);
    expect(request.request.body).toEqual({ queryText: '', animalId: 7 });
    request.flush(null);
  });
});

describe('SearchService.getTop', () => {
  let service: SearchService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SearchService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for the last 30 days by default', () => {
    service.getTop().subscribe();
    const request = http.expectOne((req) => req.url === `${environment.apiUrl}/searches/top`);
    expect(request.request.params.get('limit')).toBe('5');
    expect(request.request.params.get('days')).toBe('30');
    request.flush([]);
  });

  it('passes the chosen window', () => {
    service.getTop(5, 7).subscribe();
    const request = http.expectOne((req) => req.url.endsWith('/searches/top'));
    expect(request.request.params.get('days')).toBe('7');
    request.flush([]);
  });

  it('asks for the home top-search limit when requested', () => {
    service.getTop(7, 30).subscribe();
    const request = http.expectOne((req) => req.url.endsWith('/searches/top'));
    expect(request.request.params.get('limit')).toBe('7');
    expect(request.request.params.get('days')).toBe('30');
    request.flush([]);
  });


  it('sends days=0 for all time', () => {
    service.getTop(5, 0).subscribe();
    const request = http.expectOne((req) => req.url.endsWith('/searches/top'));
    expect(request.request.params.get('days')).toBe('0');
    request.flush([]);
  });
});
