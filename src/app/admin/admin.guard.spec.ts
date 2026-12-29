import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { adminGuard, adminOnlyGuard, adminPageGuard, keyHolderGuard } from './admin.guard';
import { ADMIN_KEY_STORAGE, AdminKeyService } from './admin-key.service';
import { firstValueFrom } from 'rxjs';
import { Observable } from 'rxjs';

describe('adminGuard', () => {
  let http: HttpTestingController;

  function run(url: string) {
    return TestBed.runInInjectionContext(() =>
      adminGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );
  }

  function runAdminOnly(url: string) {
    return TestBed.runInInjectionContext(() =>
      adminOnlyGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );
  }

  function runAdminPage(url: string) {
    return TestBed.runInInjectionContext(() =>
      adminPageGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );
  }

  function runKeyHolder() {
    return TestBed.runInInjectionContext(() =>
      keyHolderGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('sends locked visitors to /admin and remembers where they wanted to go', async () => {
    const result = await firstValueFrom(run('/animals/3/edit') as Observable<boolean | UrlTree>);
    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/admin?returnUrl=%2Fanimals%2F3%2Fedit',
    );
  });

  it.each(['admin', 'tester'] as const)('lets a %s through to edit routes', async (role) => {
    TestBed.inject(AdminKeyService).set('secret', role);
    expect(await firstValueFrom(run('/animals/new') as Observable<boolean | UrlTree>)).toBe(true);
  });

  it('allows admins on the translations route', async () => {
    TestBed.inject(AdminKeyService).set('secret', 'admin');
    expect(
      await firstValueFrom(runAdminOnly('/admin/missing') as Observable<boolean | UrlTree>),
    ).toBe(true);
  });

  it('allows locked visitors and admins to access the admin key page', async () => {
    expect(await firstValueFrom(runAdminPage('/admin') as Observable<boolean | UrlTree>)).toBe(
      true,
    );

    TestBed.inject(AdminKeyService).set('secret', 'admin');
    expect(await firstValueFrom(runAdminPage('/admin') as Observable<boolean | UrlTree>)).toBe(
      true,
    );
  });

  it('redirects testers visiting the admin page to the list', async () => {
    TestBed.inject(AdminKeyService).set('secret', 'tester');
    const result = await firstValueFrom(runAdminPage('/admin') as Observable<boolean | UrlTree>);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
  });

  it('waits for a stored role before redirecting a tester from the admin page', async () => {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, 'stored-key');
    const resultPromise = firstValueFrom(runAdminPage('/admin') as Observable<boolean | UrlTree>);
    await Promise.resolve();
    http.expectOne((request) => request.url.endsWith('/admin/check')).flush({ role: 'tester' });

    const result = await resultPromise;
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
  });

  it.each(['admin', 'tester'] as const)(
    'waits for a stored %s role before allowing edit routes',
    async (role) => {
      sessionStorage.setItem(ADMIN_KEY_STORAGE, 'stored-key');
      let settled = false;
      const resultPromise = firstValueFrom(run('/animals/new') as Observable<boolean | UrlTree>).then(
        (result) => {
          settled = true;
          return result;
        },
      );
      await Promise.resolve();
      expect(settled).toBe(false);

      http.expectOne((request) => request.url.endsWith('/admin/check')).flush({ role });
      expect(await resultPromise).toBe(true);
    },
  );

  it('sends a stored key that no longer checks out to the unlock page', async () => {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, 'expired-key');
    const resultPromise = firstValueFrom(run('/animals/3/edit') as Observable<boolean | UrlTree>);
    await Promise.resolve();
    http
      .expectOne((request) => request.url.endsWith('/admin/check'))
      .flush('expired', { status: 401, statusText: 'Unauthorized' });

    const result = await resultPromise;
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/admin?returnUrl=%2Fanimals%2F3%2Fedit',
    );
  });

  it('redirects testers from the translations route to the list', async () => {
    TestBed.inject(AdminKeyService).set('secret', 'tester');
    const result = await firstValueFrom(
      runAdminOnly('/admin/missing') as Observable<boolean | UrlTree>,
    );
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
  });

  it('sends locked visitors from the translations route to the key form', async () => {
    const result = await firstValueFrom(
      runAdminOnly('/admin/missing') as Observable<boolean | UrlTree>,
    );
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/admin?returnUrl=%2Fadmin%2Fmissing',
    );
  });

  it('waits for a stored admin role before allowing the review route', async () => {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, 'stored-key');
    let settled = false;
    const resultPromise = firstValueFrom(
      runAdminOnly('/admin/review') as Observable<boolean | UrlTree>,
    ).then((result) => {
      settled = true;
      return result;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    http.expectOne((request) => request.url.endsWith('/admin/check')).flush({ role: 'admin' });
    expect(await resultPromise).toBe(true);
  });

  it('waits for a stored tester role before sending review visitors to the list', async () => {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, 'stored-key');
    const resultPromise = firstValueFrom(
      runAdminOnly('/admin/review') as Observable<boolean | UrlTree>,
    );
    await Promise.resolve();
    http.expectOne((request) => request.url.endsWith('/admin/check')).flush({ role: 'tester' });

    const result = await resultPromise;
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
  });

  it('only allows admins to visit the review route', async () => {
    const router = TestBed.inject(Router);
    const locked = await firstValueFrom(
      runAdminOnly('/admin/review') as Observable<boolean | UrlTree>,
    );
    expect(router.serializeUrl(locked as UrlTree)).toBe('/admin?returnUrl=%2Fadmin%2Freview');
    const admin = TestBed.inject(AdminKeyService);
    admin.set('secret', 'tester');
    const tester = await firstValueFrom(
      runAdminOnly('/admin/review') as Observable<boolean | UrlTree>,
    );
    expect(router.serializeUrl(tester as UrlTree)).toBe('/');
    admin.set('secret', 'admin');
    expect(
      await firstValueFrom(runAdminOnly('/admin/review') as Observable<boolean | UrlTree>),
    ).toBe(true);
  });

  it('only allows admins to visit the habitat review route', async () => {
    const router = TestBed.inject(Router);
    const locked = await firstValueFrom(
      runAdminOnly('/admin/habitat-review') as Observable<boolean | UrlTree>,
    );
    expect(router.serializeUrl(locked as UrlTree)).toBe(
      '/admin?returnUrl=%2Fadmin%2Fhabitat-review',
    );
    const admin = TestBed.inject(AdminKeyService);
    admin.set('secret', 'tester');
    const tester = await firstValueFrom(
      runAdminOnly('/admin/habitat-review') as Observable<boolean | UrlTree>,
    );
    expect(router.serializeUrl(tester as UrlTree)).toBe('/');
    admin.set('secret', 'admin');
    expect(
      await firstValueFrom(runAdminOnly('/admin/habitat-review') as Observable<boolean | UrlTree>),
    ).toBe(true);
  });

  it('only allows admins to visit the range areas route', async () => {
    const router = TestBed.inject(Router);
    const locked = await firstValueFrom(
      runAdminOnly('/admin/range-areas') as Observable<boolean | UrlTree>,
    );
    expect(router.serializeUrl(locked as UrlTree)).toBe('/admin?returnUrl=%2Fadmin%2Frange-areas');
    const admin = TestBed.inject(AdminKeyService);
    admin.set('secret', 'tester');
    const tester = await firstValueFrom(
      runAdminOnly('/admin/range-areas') as Observable<boolean | UrlTree>,
    );
    expect(router.serializeUrl(tester as UrlTree)).toBe('/');
    admin.set('secret', 'admin');
    expect(
      await firstValueFrom(runAdminOnly('/admin/range-areas') as Observable<boolean | UrlTree>),
    ).toBe(true);
  });

  it.each(['admin', 'tester'] as const)('allows an unlocked %s to visit Stats', async (role) => {
    TestBed.inject(AdminKeyService).set('secret', role);
    expect(await firstValueFrom(runKeyHolder() as Observable<boolean | UrlTree>)).toBe(true);
  });

  it('redirects locked visitors from Stats to the list', async () => {
    const result = await firstValueFrom(runKeyHolder() as Observable<boolean | UrlTree>);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
  });

  it('waits for a stored role before allowing Stats', async () => {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, 'stored-key');
    const resultPromise = firstValueFrom(runKeyHolder() as Observable<boolean | UrlTree>);
    await Promise.resolve();
    http.expectOne((request) => request.url.endsWith('/admin/check')).flush({ role: 'tester' });
    expect(await resultPromise).toBe(true);
  });
});
