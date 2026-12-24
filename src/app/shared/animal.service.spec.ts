import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AnimalService } from './animal.service';
import { IucnCitation } from '../animal-model/animal.model';
import { environment } from '../../environments/environment';

describe('AnimalService', () => {
  let http: HttpTestingController;
  let service: AnimalService;
  const url = `${environment.apiUrl}/animals`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(AnimalService);
  });

  afterEach(() => http.verify());

  it('getAll sends no lang parameter', () => {
    service.getAll().subscribe();
    const req = http.expectOne((r) => r.url === url);
    expect(req.request.params.has('lang')).toBe(false);
    expect(req.request.urlWithParams).toBe(url);
    req.flush([]);
  });

  it('getById sends no lang parameter', () => {
    service.getById(7).subscribe();
    const req = http.expectOne((r) => r.url === `${url}/7`);
    expect(req.request.params.has('lang')).toBe(false);
    expect(req.request.urlWithParams).toBe(`${url}/7`);
    req.flush({});
  });

  it('gets the IUCN citation', () => {
    const body = {
      redListVersion: '2026-2',
      citation:
        'IUCN 2026. IUCN Red List of Threatened Species. Version 2026-2 <www.iucnredlist.org>',
    };
    let response: IucnCitation | undefined;
    service.getIucnCitation().subscribe((citation) => (response = citation));
    const req = http.expectOne(`${environment.apiUrl}/iucn/citation`);

    expect(req.request.method).toBe('GET');
    req.flush(body);
    expect(response).toEqual(body);
  });

  it('getImages does not send lang', () => {
    service.getImages(7).subscribe();
    const req = http.expectOne((r) => r.url === `${url}/7/images`);
    expect(req.request.params.keys().length).toBe(0);
    req.flush([]);
  });

  it('gets the pending review list without a language', () => {
    service.pendingReview().subscribe((animals) => expect(animals).toEqual([]));
    const req = http.expectOne(`${environment.apiUrl}/admin/review/animals`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('lang')).toBe(false);
    req.flush([]);
  });

  it('posts AI text draft fields without query parameters', () => {
    const body = { commonName: 'Shoebill', taxonomicClass: 'bird' };
    service.draftTexts(body).subscribe();
    const req = http.expectOne(`${environment.apiUrl}/ai/text-draft`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    expect(req.request.params.keys()).toEqual([]);
    req.flush({});
  });

  it('posts an approval and handles an empty response', () => {
    let response: void | undefined;
    service.approve(7).subscribe((value) => (response = value));
    const req = http.expectOne(`${environment.apiUrl}/admin/review/animals/7/approve`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(response).toBeNull();
  });

  it('posts rejection notes, including an omitted note', () => {
    service.reject(7, '  Needs a source  ').subscribe();
    const withNote = http.expectOne(`${environment.apiUrl}/admin/review/animals/7/reject`);
    expect(withNote.request.method).toBe('POST');
    expect(withNote.request.body).toEqual({ note: 'Needs a source' });
    withNote.flush(null, { status: 204, statusText: 'No Content' });

    service.reject(8, '  ').subscribe();
    const withoutNote = http.expectOne(`${environment.apiUrl}/admin/review/animals/8/reject`);
    expect(withoutNote.request.method).toBe('POST');
    expect(withoutNote.request.body).toBeNull();
    withoutNote.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('creates, updates, and deletes animals on the animals endpoint', () => {
    const payload = { commonName: 'Okapi' } as never;
    service.create(payload).subscribe();
    const created = http.expectOne(url);
    expect(created.request.method).toBe('POST');
    expect(created.request.body).toEqual(payload);
    created.flush({ id: 7 });

    service.update(7, payload).subscribe();
    const updated = http.expectOne(`${url}/7`);
    expect(updated.request.method).toBe('PUT');
    expect(updated.request.body).toEqual(payload);
    updated.flush({ id: 7 });

    service.delete(7).subscribe();
    const deleted = http.expectOne(`${url}/7`);
    expect(deleted.request.method).toBe('DELETE');
    deleted.flush(null);
  });

  it('imports from Wikipedia and looks up image credits with query parameters', () => {
    service.importFromWikipedia('Shoebill').subscribe();
    const imported = http.expectOne(
      (request) => request.url === `${environment.apiUrl}/wikipedia/import`,
    );
    expect(imported.request.method).toBe('GET');
    expect(imported.request.params.get('q')).toBe('Shoebill');
    imported.flush({});

    service.lookupImagesCredit('https://example.org/okapi.jpg').subscribe();
    const lookup = http.expectOne(
      (request) => request.url === `${environment.apiUrl}/images/lookup`,
    );
    expect(lookup.request.method).toBe('GET');
    expect(lookup.request.params.get('url')).toBe('https://example.org/okapi.jpg');
    lookup.flush({ url: 'https://example.org/okapi.jpg' });
  });

  it('propagates review errors to the caller', () => {
    let status = 0;
    service.approve(7).subscribe({ error: (error) => (status = error.status) });
    const req = http.expectOne(`${environment.apiUrl}/admin/review/animals/7/approve`);
    req.flush(null, { status: 409, statusText: 'Conflict' });
    expect(status).toBe(409);
  });
});
