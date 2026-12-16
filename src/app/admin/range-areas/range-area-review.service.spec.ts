import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { RangeAreaReviewService, type RangeAreaReview } from './range-area-review.service';

describe('RangeAreaReviewService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads both range review lists from the admin endpoint', () => {
    const service = TestBed.inject(RangeAreaReviewService);
    const review: RangeAreaReview = { legacyOceania: [], asiaReview: [] };
    const result = vi.fn();
    service.getReview().subscribe(result);

    const request = http.expectOne(`${environment.apiUrl}/admin/range-areas`);
    expect(request.request.method).toBe('GET');
    request.flush(review);

    expect(result).toHaveBeenCalledWith(review);
  });
});
