import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { adminKeyInterceptor } from './admin-key.interceptor';
import { ADMIN_KEY_STORAGE, AdminKeyService } from './admin-key.service';
import { GameAccessService } from './game-access.service';
import { SectionAccessCookieService } from './section-access-cookie.service';
import { environment } from '../../environments/environment';

describe('GameAccessService', () => {
  let http: HttpTestingController;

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
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  function create() {
    const admin = TestBed.inject(AdminKeyService);
    const service = TestBed.inject(GameAccessService);
    TestBed.tick();
    return { admin, service };
  }

  it('waits for role validation, grants both cookies for admins, and refreshes access on role changes', async () => {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, 'stored-test-key');
    const { admin, service } = create();
    await Promise.resolve();

    const check = http.expectOne(admin.checkUrl);
    expect(check.request.headers.get('X-Admin-Key')).toBe('stored-test-key');
    http.expectNone(`${environment.apiUrl}/game-access`);
    check.flush({ role: 'tester' });
    TestBed.tick();

    const testerAccess = http.expectOne(
      (request) => request.method === 'GET' && request.url === `${environment.apiUrl}/game-access`,
    );
    expect(testerAccess.request.headers.get('X-Admin-Key')).toBe('stored-test-key');
    testerAccess.flush({ adminOnly: true, allowed: false });
    expect(service.visible()).toBe(false);
    const staleDeletes = http.match((request) => request.method === 'DELETE');
    expect(staleDeletes.map((request) => request.request.url).sort()).toEqual([
      `${environment.apiUrl}/extinct-access`,
      `${environment.apiUrl}/game-access`,
    ]);
    staleDeletes.forEach((request) => request.flush(null));
    http.expectNone(`${environment.apiUrl}/game-access`);
    http.expectNone(`${environment.apiUrl}/extinct-access`);

    admin.set('fake-admin-key', 'admin');
    TestBed.tick();
    const adminAccess = http.expectOne(
      (request) => request.method === 'GET' && request.url === `${environment.apiUrl}/game-access`,
    );
    expect(adminAccess.request.headers.get('X-Admin-Key')).toBe('fake-admin-key');
    const gameGrant = http.expectOne({ method: 'POST', url: `${environment.apiUrl}/game-access` });
    const extinctGrant = http.expectOne({
      method: 'POST',
      url: `${environment.apiUrl}/extinct-access`,
    });
    expect(gameGrant.request.headers.get('X-Admin-Key')).toBe('fake-admin-key');
    expect(extinctGrant.request.headers.get('X-Admin-Key')).toBe('fake-admin-key');
    expect(service.visible()).toBe(true);
    adminAccess.flush({ adminOnly: true, allowed: true });
    gameGrant.flush(null);
    extinctGrant.flush(null);

    admin.set('fake-tester-key', 'tester');
    TestBed.tick();
    const updatedTesterAccess = http.expectOne(
      (request) => request.method === 'GET' && request.url === `${environment.apiUrl}/game-access`,
    );
    expect(updatedTesterAccess.request.headers.get('X-Admin-Key')).toBe('fake-tester-key');
    updatedTesterAccess.flush({ adminOnly: true, allowed: false });
    expect(service.visible()).toBe(false);
    const deletes = http.match((request) => request.method === 'DELETE');
    expect(deletes.map((request) => request.request.url).sort()).toEqual([
      `${environment.apiUrl}/extinct-access`,
      `${environment.apiUrl}/game-access`,
    ]);
    deletes.forEach((request) => request.flush(null));
    http.expectNone(`${environment.apiUrl}/game-access`);
    http.expectNone(`${environment.apiUrl}/extinct-access`);
  });

  it('shows the game to everyone only when the server reports that its lock is off', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/game-access`).flush({ adminOnly: false, allowed: true });

    expect(service.visible()).toBe(true);
  });

  it('keeps the game hidden when the lock is on even if the server marks the visitor allowed', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/game-access`).flush({ adminOnly: true, allowed: true });

    expect(service.visible()).toBe(false);
  });

  it('keeps the game hidden when the lock is off but the visitor is not allowed', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/game-access`).flush({ adminOnly: false, allowed: false });

    expect(service.visible()).toBe(false);
  });

  it('grants both section cookies after restoring an admin key', async () => {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, 'stored-admin-key');
    const { admin, service } = create();
    await Promise.resolve();

    http.expectOne(admin.checkUrl).flush({ role: 'admin' });
    TestBed.tick();

    const gameAccess = http.expectOne(
      (request) => request.method === 'GET' && request.url === `${environment.apiUrl}/game-access`,
    );
    const gameGrant = http.expectOne({ method: 'POST', url: `${environment.apiUrl}/game-access` });
    const extinctGrant = http.expectOne({
      method: 'POST',
      url: `${environment.apiUrl}/extinct-access`,
    });
    expect(service.visible()).toBe(true);
    gameAccess.flush({ adminOnly: true, allowed: true });
    gameGrant.flush(null);
    extinctGrant.flush(null);
  });

  it('clears both cookies when a stored admin key has expired', async () => {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, 'expired-admin-key');
    const { admin, service } = create();
    await Promise.resolve();

    http.expectOne(admin.checkUrl).flush('expired', { status: 401, statusText: 'Unauthorized' });
    TestBed.tick();

    const access = http.expectOne(
      (request) => request.method === 'GET' && request.url === `${environment.apiUrl}/game-access`,
    );
    const deletes = http.match((request) => request.method === 'DELETE');
    expect(deletes.map((request) => request.request.url).sort()).toEqual([
      `${environment.apiUrl}/extinct-access`,
      `${environment.apiUrl}/game-access`,
    ]);
    expect(service.visible()).toBe(false);
    access.flush({ adminOnly: true, allowed: false });
    deletes.forEach((request) => request.flush(null));
  });

  it('clears both cookies when a stored key cannot be verified at startup', async () => {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, 'stored-admin-key');
    const { admin, service } = create();
    await Promise.resolve();

    http.expectOne(admin.checkUrl).flush('down', { status: 503, statusText: 'Service Unavailable' });
    TestBed.tick();

    const access = http.expectOne(
      (request) => request.method === 'GET' && request.url === `${environment.apiUrl}/game-access`,
    );
    const deletes = http.match((request) => request.method === 'DELETE');
    expect(deletes.map((request) => request.request.url).sort()).toEqual([
      `${environment.apiUrl}/extinct-access`,
      `${environment.apiUrl}/game-access`,
    ]);
    expect(admin.key()).toBe('stored-admin-key');
    expect(service.visible()).toBe(false);
    access.flush({ adminOnly: true, allowed: false });
    deletes.forEach((request) => request.flush(null));
  });

  it('ignores a stale game-access response after the role changes', () => {
    const { admin, service } = create();
    const first = http.expectOne(
      (request) => request.method === 'GET' && request.url === `${environment.apiUrl}/game-access`,
    );

    admin.set('fake-admin-key', 'admin');
    TestBed.tick();
    const second = http.expectOne(
      (request) => request.method === 'GET' && request.url === `${environment.apiUrl}/game-access`,
    );
    http.expectOne({ method: 'POST', url: `${environment.apiUrl}/game-access` }).flush(null);
    http.expectOne({ method: 'POST', url: `${environment.apiUrl}/extinct-access` }).flush(null);

    expect(first.cancelled).toBe(true);
    second.flush({ adminOnly: true, allowed: true });

    expect(service.access()).toEqual({ adminOnly: true, allowed: true });
    expect(service.visible()).toBe(true);
  });

  it('fails closed when the game access payload is not a boolean pair', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/game-access`).flush({
      adminOnly: 'false',
      allowed: 'true',
    });

    expect(service.access()).toBeNull();
    expect(service.visible()).toBe(false);
  });

  it('fails closed when the game access payload is incomplete', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/game-access`).flush({ allowed: true });

    expect(service.access()).toBeNull();
    expect(service.visible()).toBe(false);
  });

  it('fails closed when the game access check is missing', () => {
    const { service } = create();
    http
      .expectOne(`${environment.apiUrl}/game-access`)
      .flush('missing', { status: 404, statusText: 'Not Found' });

    expect(service.access()).toBeNull();
    expect(service.visible()).toBe(false);
  });

  it('fails closed when the game access check has a network error', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/game-access`).error(new ProgressEvent('error'));

    expect(service.access()).toBeNull();
    expect(service.visible()).toBe(false);
  });

  it('clears both cookies after an admin locks the key', () => {
    const { admin } = create();
    http.expectOne(`${environment.apiUrl}/game-access`).flush({ adminOnly: true, allowed: false });

    admin.set('fake-admin-key', 'admin');
    TestBed.tick();
    http
      .expectOne(
        (request) =>
          request.method === 'GET' && request.url === `${environment.apiUrl}/game-access`,
      )
      .flush({ adminOnly: true, allowed: true });
    http.expectOne({ method: 'POST', url: `${environment.apiUrl}/game-access` }).flush(null);
    http.expectOne({ method: 'POST', url: `${environment.apiUrl}/extinct-access` }).flush(null);

    admin.clear();
    TestBed.tick();
    const deletes = http.match((request) => request.method === 'DELETE');
    expect(deletes.map((request) => request.request.url).sort()).toEqual([
      `${environment.apiUrl}/extinct-access`,
      `${environment.apiUrl}/game-access`,
    ]);
    deletes.forEach((request) => request.flush(null));
    http.expectOne(`${environment.apiUrl}/game-access`).flush({ adminOnly: true, allowed: false });
  });
});
