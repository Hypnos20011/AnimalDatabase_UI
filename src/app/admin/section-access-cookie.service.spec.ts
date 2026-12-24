import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { adminKeyInterceptor } from './admin-key.interceptor';
import { AdminKeyService } from './admin-key.service';
import { SECTION_NAVIGATOR, SectionAccessCookieService } from './section-access-cookie.service';
import { environment } from '../../environments/environment';

describe('SectionAccessCookieService', () => {
  let http: HttpTestingController;
  const navigate = vi.fn();

  beforeEach(() => {
    sessionStorage.clear();
    navigate.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([adminKeyInterceptor])),
        provideHttpClientTesting(),
        { provide: SECTION_NAVIGATOR, useValue: navigate },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AdminKeyService).set('fake-admin-key', 'admin');
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('posts the access grant before navigating to the requested same-tab path', () => {
    const service = TestBed.inject(SectionAccessCookieService);
    service.open('game', '/game/');

    const request = http.expectOne(`${environment.apiUrl}/game-access`);
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('X-Admin-Key')).toBe('fake-admin-key');
    expect(request.request.body).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    request.flush(null);

    expect(navigate).toHaveBeenCalledWith('/game/');
  });

  it('navigates after a failed grant only when the section is open to everyone', () => {
    const service = TestBed.inject(SectionAccessCookieService);
    service.open('extinct', '/extinct/', true);
    http
      .expectOne(`${environment.apiUrl}/extinct-access`)
      .flush('unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(navigate).toHaveBeenCalledWith('/extinct/');
    expect(service.error()).toBe('');
  });

  it.each([
    ['game', '/game/', 'game', 'Could not open the game section. Try again.'],
    ['extinct', '/extinct/', 'extinct', 'Could not open the extinct animals section. Try again.'],
  ] as const)(
    'shows an error and stays on the current page when a locked %s grant fails',
    (section, path, endpoint, message) => {
      const service = TestBed.inject(SectionAccessCookieService);
      service.open(section, path);
      http
        .expectOne(`${environment.apiUrl}/${endpoint}-access`)
        .flush('unauthorized', { status: 401, statusText: 'Unauthorized' });

      expect(navigate).not.toHaveBeenCalled();
      expect(service.error()).toBe(message);
    },
  );

  it('clears access cookies without surfacing DELETE failures', () => {
    const service = TestBed.inject(SectionAccessCookieService);
    service.clear('extinct');
    http
      .expectOne({ method: 'DELETE', url: `${environment.apiUrl}/extinct-access` })
      .flush('unavailable', { status: 503, statusText: 'Service Unavailable' });

    expect(navigate).not.toHaveBeenCalled();
  });

  it('still clears a section cookie after an in-flight grant fails', () => {
    const service = TestBed.inject(SectionAccessCookieService);
    service.grantQuietly('game');
    service.clear('game');

    const grant = http.expectOne({ method: 'POST', url: `${environment.apiUrl}/game-access` });
    http.expectNone({ method: 'DELETE', url: `${environment.apiUrl}/game-access` });
    grant.flush('unauthorized', { status: 401, statusText: 'Unauthorized' });
    http.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/game-access` }).flush(null);
  });

  it('waits for an in-flight grant before clearing that section cookie', () => {
    const service = TestBed.inject(SectionAccessCookieService);
    service.grantQuietly('game');
    service.clear('game');

    const grant = http.expectOne({ method: 'POST', url: `${environment.apiUrl}/game-access` });
    http.expectNone({ method: 'DELETE', url: `${environment.apiUrl}/game-access` });
    grant.flush(null);
    http.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/game-access` }).flush(null);
  });

  it('shares one in-flight grant across concurrent callers for the same section', () => {
    const service = TestBed.inject(SectionAccessCookieService);
    const first = vi.fn();
    const second = vi.fn();

    service.grant('game').subscribe({ next: first });
    service.grant('game').subscribe({ next: second });

    const request = http.expectOne({ method: 'POST', url: `${environment.apiUrl}/game-access` });
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    request.flush(null);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('posts a new grant after the previous grant for that section has finished', () => {
    const service = TestBed.inject(SectionAccessCookieService);
    service.grant('extinct').subscribe();
    http.expectOne({ method: 'POST', url: `${environment.apiUrl}/extinct-access` }).flush(null);

    service.grant('extinct').subscribe();
    http.expectOne({ method: 'POST', url: `${environment.apiUrl}/extinct-access` }).flush(null);
  });

  it('grants game and extinct independently', () => {
    const service = TestBed.inject(SectionAccessCookieService);
    service.grant('game').subscribe();
    service.grant('extinct').subscribe();

    http.expectOne({ method: 'POST', url: `${environment.apiUrl}/game-access` }).flush(null);
    http.expectOne({ method: 'POST', url: `${environment.apiUrl}/extinct-access` }).flush(null);
  });

  it('swallows a quiet grant failure', () => {
    const service = TestBed.inject(SectionAccessCookieService);
    service.grantQuietly('game');
    http
      .expectOne({ method: 'POST', url: `${environment.apiUrl}/game-access` })
      .flush('unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(navigate).not.toHaveBeenCalled();
    expect(service.error()).toBe('');
  });

  it('clears a previous grant error when opening a section again', () => {
    const service = TestBed.inject(SectionAccessCookieService);
    service.open('game', '/game/');
    http
      .expectOne(`${environment.apiUrl}/game-access`)
      .flush('unauthorized', { status: 401, statusText: 'Unauthorized' });
    expect(service.error()).toBe('Could not open the game section. Try again.');

    service.open('game', '/game/');
    expect(service.error()).toBe('');
    http.expectOne(`${environment.apiUrl}/game-access`).flush(null);

    expect(navigate).toHaveBeenCalledWith('/game/');
    expect(service.error()).toBe('');
  });
});
