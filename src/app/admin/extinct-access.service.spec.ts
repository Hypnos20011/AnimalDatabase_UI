import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { adminKeyInterceptor } from './admin-key.interceptor';
import { ADMIN_KEY_STORAGE, AdminKeyService } from './admin-key.service';
import { ExtinctAccessService } from './extinct-access.service';
import { environment } from '../../environments/environment';

describe('ExtinctAccessService', () => {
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
    const service = TestBed.inject(ExtinctAccessService);
    TestBed.tick();
    return { admin, service };
  }

  it('waits for stored-key validation, then refreshes when the role changes', async () => {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, 'stored-test-key');
    const { admin, service } = create();
    await Promise.resolve();

    const check = http.expectOne(admin.checkUrl);
    expect(check.request.headers.get('X-Admin-Key')).toBe('stored-test-key');
    http.expectNone(`${environment.apiUrl}/extinct-access`);
    check.flush({ role: 'tester' });
    TestBed.tick();

    const testerAccess = http.expectOne(`${environment.apiUrl}/extinct-access`);
    expect(testerAccess.request.headers.get('X-Admin-Key')).toBe('stored-test-key');
    testerAccess.flush({ adminOnly: true, allowed: false });
    expect(service.allowed()).toBe(false);

    admin.set('fake-admin-key', 'admin');
    TestBed.tick();
    const adminAccess = http.expectOne(`${environment.apiUrl}/extinct-access`);
    expect(adminAccess.request.headers.get('X-Admin-Key')).toBe('fake-admin-key');
    expect(service.allowed()).toBe(true);
    adminAccess.flush({ adminOnly: true, allowed: true });

    admin.set('fake-tester-key', 'tester');
    TestBed.tick();
    const updatedTesterAccess = http.expectOne(`${environment.apiUrl}/extinct-access`);
    expect(updatedTesterAccess.request.headers.get('X-Admin-Key')).toBe('fake-tester-key');
    updatedTesterAccess.flush({ adminOnly: true, allowed: false });
    expect(service.allowed()).toBe(false);
  });

  it('allows everyone when the server reports that the lock is off', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/extinct-access`).flush({
      adminOnly: false,
      allowed: true,
    });

    expect(service.allowed()).toBe(true);
  });

  it('keeps extinct animals hidden when the lock is off but the visitor is not allowed', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/extinct-access`).flush({
      adminOnly: false,
      allowed: false,
    });

    expect(service.allowed()).toBe(false);
  });

  it('allows a visitor when the server marks them allowed even if the lock is on', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/extinct-access`).flush({
      adminOnly: true,
      allowed: true,
    });

    expect(service.allowed()).toBe(true);
  });

  it('fails closed for visitors when the access payload is not a boolean pair', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/extinct-access`).flush({
      adminOnly: 'false',
      allowed: 'true',
    });

    expect(service.access()).toBeNull();
    expect(service.allowed()).toBe(false);
  });

  it('fails closed for visitors when the access payload is incomplete', () => {
    const { service } = create();
    http.expectOne(`${environment.apiUrl}/extinct-access`).flush({ adminOnly: true });

    expect(service.access()).toBeNull();
    expect(service.allowed()).toBe(false);
  });

  it('fails closed for visitors when the access request returns 404', () => {
    const { service } = create();
    http
      .expectOne(`${environment.apiUrl}/extinct-access`)
      .flush('missing', { status: 404, statusText: 'Not Found' });

    expect(service.access()).toBeNull();
    expect(service.allowed()).toBe(false);
  });

  it('fails closed for visitors on network errors but keeps access for an admin', () => {
    const { admin, service } = create();
    http.expectOne(`${environment.apiUrl}/extinct-access`).error(new ProgressEvent('error'));

    expect(service.allowed()).toBe(false);

    admin.set('fake-admin-key', 'admin');
    TestBed.tick();
    http
      .expectOne(`${environment.apiUrl}/extinct-access`)
      .flush('offline', { status: 503, statusText: 'Service Unavailable' });

    expect(service.allowed()).toBe(true);
  });
});
