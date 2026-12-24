import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FormOptionsService } from './form-options.service';
import { FORM_OPTIONS_FIXTURE } from '../animal-form/animal-form-test-support';
import { environment } from '../../environments/environment';

describe('FormOptionsService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the API options once and replays them to later subscribers', () => {
    const service = TestBed.inject(FormOptionsService);
    const first = vi.fn();
    const second = vi.fn();
    service.get().subscribe(first);
    service.get().subscribe(second);

    const request = http.expectOne(`${environment.apiUrl}/form-options`);
    expect(request.request.method).toBe('GET');
    request.flush(FORM_OPTIONS_FIXTURE);

    expect(first).toHaveBeenCalledWith(FORM_OPTIONS_FIXTURE);
    expect(second).toHaveBeenCalledWith(FORM_OPTIONS_FIXTURE);
    http.expectNone(`${environment.apiUrl}/form-options`);
  });

  it('propagates an options request failure', () => {
    const service = TestBed.inject(FormOptionsService);
    const error = vi.fn();
    service.get().subscribe({ error });

    http.expectOne(`${environment.apiUrl}/form-options`).flush('Unavailable', {
      status: 500,
      statusText: 'Server Error',
    });

    expect(error).toHaveBeenCalledOnce();
  });

  it('loads endemic places with a fresh request', () => {
    const service = TestBed.inject(FormOptionsService);
    const places = ['Lord Howe Island', 'Madagascar', 'São Tomé'];
    const first = vi.fn();
    service.getEndemicPlaces().subscribe(first);

    const firstRequest = http.expectOne(`${environment.apiUrl}/form-options/endemic-places`);
    expect(firstRequest.request.method).toBe('GET');
    firstRequest.flush(places);
    expect(first).toHaveBeenCalledWith(places);

    service.getEndemicPlaces().subscribe();
    http.expectOne(`${environment.apiUrl}/form-options/endemic-places`).flush(places);
  });

  it('propagates an endemic-places request failure', () => {
    const service = TestBed.inject(FormOptionsService);
    const error = vi.fn();
    service.getEndemicPlaces().subscribe({ error });

    http.expectOne(`${environment.apiUrl}/form-options/endemic-places`).flush('Unavailable', {
      status: 500,
      statusText: 'Server Error',
    });

    expect(error).toHaveBeenCalledOnce();
  });
});
