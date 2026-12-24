import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { adminKeyInterceptor } from './admin-key.interceptor';
import { ADMIN_KEY_STORAGE, AdminKeyService } from './admin-key.service';
import { environment } from '../../environments/environment';

@Component({ standalone: true, template: '' })
class InterceptorRouteStub {}

describe('adminKeyInterceptor', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  let admin: AdminKeyService;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([adminKeyInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    admin = TestBed.inject(AdminKeyService);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as never;
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('adds the header to API requests when unlocked', () => {
    admin.set('secret', 'admin');
    client.delete(`${environment.apiUrl}/animals/2`).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/animals/2`);
    expect(request.request.headers.get('X-Admin-Key')).toBe('secret');
    request.flush(null);
  });

  it('keeps an explicit admin key header instead of the stored session key', () => {
    admin.set('session-key', 'admin');
    client
      .get(`${environment.apiUrl}/admin/check`, { headers: { 'X-Admin-Key': 'typed-key' } })
      .subscribe();
    const request = http.expectOne(`${environment.apiUrl}/admin/check`);
    expect(request.request.headers.get('X-Admin-Key')).toBe('typed-key');
    request.flush({ role: 'tester' });
  });

  it('sends no header while locked', () => {
    client.get(`${environment.apiUrl}/animals`).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/animals`);
    expect(request.request.headers.has('X-Admin-Key')).toBe(false);
    request.flush([]);
  });

  it('never sends the key to other hosts', () => {
    admin.set('secret', 'admin');
    client.get('https://en.wikipedia.org/api/rest_v1/page/summary/Okapi').subscribe();
    const request = http.expectOne((req) => req.url.startsWith('https://en.wikipedia.org'));
    expect(request.request.headers.has('X-Admin-Key')).toBe(false);
    request.flush({});
  });

  it('never sends the key to same-origin URLs outside the API', () => {
    admin.set('secret', 'admin');
    client.get('/og-image.png').subscribe();
    const request = http.expectOne('/og-image.png');
    expect(request.request.headers.has('X-Admin-Key')).toBe(false);
    request.flush(null);
  });

  it.each(['/apiary', '/api-docs'])('never sends the key to the lookalike path %s', (url) => {
    admin.set('secret', 'admin');
    client.get(url).subscribe();
    const request = http.expectOne(url);
    expect(request.request.headers.has('X-Admin-Key')).toBe(false);
    request.flush(null);
  });

  it('clears the key and goes to the unlock page when an API read returns 401', () => {
    admin.set('stale', 'admin');
    let failed = false;
    client.get(`${environment.apiUrl}/admin/review/animals`).subscribe({
      error: () => (failed = true),
    });

    http
      .expectOne(`${environment.apiUrl}/admin/review/animals`)
      .flush('A valid admin key is required.', { status: 401, statusText: 'Unauthorized' });

    expect(failed).toBe(true);
    expect(admin.unlocked()).toBe(false);
    expect(sessionStorage.getItem(ADMIN_KEY_STORAGE)).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/admin'], { queryParams: {} });
  });

  it('clears the key and goes to the unlock page when a write returns 401', () => {
    admin.set('stale', 'admin');
    let failed = false;
    client.put(`${environment.apiUrl}/animals/2`, {}).subscribe({ error: () => (failed = true) });

    http
      .expectOne(`${environment.apiUrl}/animals/2`)
      .flush('A valid admin key is required.', { status: 401, statusText: 'Unauthorized' });

    expect(failed).toBe(true);
    expect(admin.unlocked()).toBe(false);
    expect(sessionStorage.getItem(ADMIN_KEY_STORAGE)).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/admin'], { queryParams: {} });
  });

  it.each(['game-access', 'extinct-access'])(
    'keeps the key and avoids a redirect when a %s cookie grant returns 401',
    (section) => {
      admin.set('fake-admin-key', 'admin');
      client.post(`${environment.apiUrl}/${section}`, null).subscribe({ error: () => undefined });

      const request = http.expectOne(`${environment.apiUrl}/${section}`);
      expect(request.request.headers.get('X-Admin-Key')).toBe('fake-admin-key');
      request.flush('unauthorized', { status: 401, statusText: 'Unauthorized' });

      expect(admin.role()).toBe('admin');
      expect(admin.key()).toBe('fake-admin-key');
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it.each(['game-access', 'extinct-access'])(
    'keeps the key and avoids a redirect when a %s cookie clear returns 401',
    (section) => {
      admin.set('fake-admin-key', 'admin');
      client.delete(`${environment.apiUrl}/${section}`).subscribe({ error: () => undefined });

      const request = http.expectOne(`${environment.apiUrl}/${section}`);
      expect(request.request.method).toBe('DELETE');
      expect(request.request.headers.get('X-Admin-Key')).toBe('fake-admin-key');
      request.flush('unauthorized', { status: 401, statusText: 'Unauthorized' });

      expect(admin.role()).toBe('admin');
      expect(admin.key()).toBe('fake-admin-key');
      expect(sessionStorage.getItem(ADMIN_KEY_STORAGE)).toBe('fake-admin-key');
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it('remembers the current page when a write returns 401', async () => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'animals/:id/edit', component: InterceptorRouteStub }]),
        provideHttpClient(withInterceptors([adminKeyInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    admin = TestBed.inject(AdminKeyService);
    const router = TestBed.inject(Router);
    navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true) as never;
    await router.navigateByUrl('/animals/2/edit');

    admin.set('stale', 'admin');
    client.put(`${environment.apiUrl}/animals/2`, {}).subscribe({ error: () => undefined });
    http
      .expectOne(`${environment.apiUrl}/animals/2`)
      .flush('A valid admin key is required.', { status: 401, statusText: 'Unauthorized' });

    expect(admin.unlocked()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/admin'], {
      queryParams: { returnUrl: '/animals/2/edit' },
    });
  });

  it('remembers the current page when an API read returns 401', async () => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'animals/:id', component: InterceptorRouteStub }]),
        provideHttpClient(withInterceptors([adminKeyInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    admin = TestBed.inject(AdminKeyService);
    const router = TestBed.inject(Router);
    navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true) as never;
    await router.navigateByUrl('/animals/2');

    admin.set('stale', 'admin');
    client.get(`${environment.apiUrl}/animals/2`).subscribe({ error: () => undefined });
    http
      .expectOne(`${environment.apiUrl}/animals/2`)
      .flush('A valid admin key is required.', { status: 401, statusText: 'Unauthorized' });

    expect(admin.unlocked()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/admin'], {
      queryParams: { returnUrl: '/animals/2' },
    });
  });

  it('leaves the key alone on other errors', () => {
    admin.set('secret', 'admin');
    client.delete(`${environment.apiUrl}/animals/2`).subscribe({ error: () => undefined });
    http
      .expectOne(`${environment.apiUrl}/animals/2`)
      .flush('boom', { status: 500, statusText: 'Server Error' });

    expect(admin.unlocked()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('keeps the tester key and does not redirect on 403', () => {
    admin.set('tester-secret', 'tester');
    client.delete(`${environment.apiUrl}/animals/2`).subscribe({ error: () => undefined });
    http
      .expectOne(`${environment.apiUrl}/animals/2`)
      .flush('Forbidden', { status: 403, statusText: 'Forbidden' });

    expect(admin.key()).toBe('tester-secret');
    expect(admin.role()).toBe('tester');
    expect(admin.unlocked()).toBe(true);
    expect(sessionStorage.getItem(ADMIN_KEY_STORAGE)).toBe('tester-secret');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not redirect when the key check itself says 401', () => {
    admin.verify('wrong').subscribe();
    http
      .expectOne(`${environment.apiUrl}/admin/check`)
      .flush('nope', { status: 401, statusText: 'Unauthorized' });

    expect(navigate).not.toHaveBeenCalled();
  });
});
