import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CommonsPhotosService } from './commons-photos.service';
import { environment } from '../../environments/environment';

describe('CommonsPhotosService', () => {
  let http: HttpTestingController;
  let service: CommonsPhotosService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(CommonsPhotosService);
  });

  afterEach(() => http.verify());

  it('requests the first page without an animal id', () => {
    service.getCandidates('Aptenodytes forsteri').subscribe();
    const request = http.expectOne(
      `${environment.apiUrl}/images/commons-candidates?scientificName=Aptenodytes%20forsteri&source=commons`,
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys()).toEqual(['scientificName', 'source']);
    expect(request.request.params.get('source')).toBe('commons');
    request.flush({});
  });

  it('passes the cursor and animal id on later edit pages', () => {
    service.getCandidates('Aptenodytes forsteri', 'page-token', 42).subscribe();
    const request = http.expectOne(
      (candidate) => candidate.url === `${environment.apiUrl}/images/commons-candidates`,
    );

    expect(request.request.params.get('scientificName')).toBe('Aptenodytes forsteri');
    expect(request.request.params.get('cursor')).toBe('page-token');
    expect(request.request.params.get('animalId')).toBe('42');
    expect(request.request.params.get('source')).toBe('commons');
    request.flush({});
  });

  it('passes iNaturalist as the selected provider', () => {
    service.getCandidates('Aptenodytes forsteri', null, null, 'inaturalist').subscribe();
    const request = http.expectOne(
      (candidate) => candidate.url === `${environment.apiUrl}/images/commons-candidates`,
    );

    expect(request.request.params.get('scientificName')).toBe('Aptenodytes forsteri');
    expect(request.request.params.get('source')).toBe('inaturalist');
    request.flush({});
  });

  it('preserves API errors for the picker to map', () => {
    let received: unknown;
    service
      .getCandidates('Aptenodytes forsteri')
      .subscribe({ error: (error) => (received = error) });
    http
      .expectOne((request) => request.url === `${environment.apiUrl}/images/commons-candidates`)
      .flush('Wikimedia Commons is busy right now.', { status: 503, statusText: 'Unavailable' });

    expect(received).toBeInstanceOf(HttpErrorResponse);
    expect((received as HttpErrorResponse).status).toBe(503);
    expect((received as HttpErrorResponse).error).toBe('Wikimedia Commons is busy right now.');
  });
});
