import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { HabitatTypeReviewService } from './habitat-type-review.service';

describe('HabitatTypeReviewService', () => {
  let service: HabitatTypeReviewService;
  let http: HttpTestingController;
  const reviewUrl = `${environment.apiUrl}/admin/habitat-types/review`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(HabitatTypeReviewService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads review items from the admin habitat review endpoint', () => {
    const items = [
      {
        id: 8,
        commonName: 'Blue-ringed octopus',
        scientificName: 'Hapalochlaena lunulata',
        habitat: 'Tide pools and coral reefs',
        currentHabitatTypes: ['ocean'],
        suggestedNewTypes: ['coast', 'coral reef'],
      },
    ];
    let response: unknown;
    service.getReviewItems().subscribe((value) => (response = value));

    const request = http.expectOne(reviewUrl);
    expect(request.request.method).toBe('GET');
    request.flush(items);

    expect(response).toEqual(items);
  });

  it('posts the selected habitat types using the animal review route and request shape', () => {
    let response: unknown;
    service.addSelectedTypes(8, ['coast', 'coral reef']).subscribe((value) => (response = value));

    const request = http.expectOne(`${reviewUrl}/8`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ habitatTypes: ['coast', 'coral reef'] });
    request.flush({ id: 8, habitatTypes: ['ocean', 'coast', 'coral reef'] });

    expect(response).toEqual({ id: 8, habitatTypes: ['ocean', 'coast', 'coral reef'] });
  });
});
