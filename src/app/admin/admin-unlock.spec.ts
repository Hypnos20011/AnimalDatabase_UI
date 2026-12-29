import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AdminUnlock } from './admin-unlock';
import type { AdminRole } from './admin-key.service';
import { AdminKeyService } from './admin-key.service';
import { SectionAccessCookieService } from './section-access-cookie.service';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { AnimalService } from '../shared/animal.service';

describe('AdminUnlock', () => {
  async function setup(
    verify: (key: string) => Observable<AdminRole | null>,
    returnUrl?: string,
    initialRole?: AdminRole,
    failSectionGrant = false,
  ) {
    sessionStorage.clear();
    const sectionError = signal('');
    const openSection = vi.fn((section: string) => {
      if (failSectionGrant) {
        const message =
          section === 'extinct'
            ? 'Could not open the extinct animals section. Try again.'
            : 'Could not open the game section. Try again.';
        sectionError.set(message);
      }
    });
    TestBed.configureTestingModule({
      imports: [AdminUnlock],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: AnimalService, useValue: { pendingReview: vi.fn(() => of([])) } },
        {
          provide: SectionAccessCookieService,
          useValue: { open: openSection, error: sectionError },
        },
      ],
    });
    const admin = TestBed.inject(AdminKeyService);
    if (initialRole) admin.set('fake-admin-key', initialRole);
    const verifySpy = vi.spyOn(admin, 'verify').mockImplementation(verify);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AdminUnlock);
    if (returnUrl) fixture.componentRef.setInput('returnUrl', returnUrl);
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await settle();
    const submit = async (key: string) => {
      const input = element.querySelector<HTMLInputElement>('input[type="password"]')!;
      input.value = key;
      input.dispatchEvent(new Event('input'));
      await settle();
      element.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      await settle();
    };
    return {
      fixture,
      admin,
      verifySpy,
      navigate,
      openSection,
      sectionError,
      element,
      settle,
      submit,
    };
  }

  afterEach(() => sessionStorage.clear());

  it('shows one password field and an Unlock button', async () => {
    const { element } = await setup(() => of('admin'));
    expect(element.querySelector('.unlock-card')).not.toBeNull();
    expect(element.querySelectorAll('input').length).toBe(1);
    expect(element.querySelector('input')!.type).toBe('password');
    expect(element.querySelector('button[type="submit"]')!.textContent!.trim()).toBe('Unlock');
    expect(element.querySelector('.unlock-card > a.btn-secondary')?.textContent?.trim()).toBe(
      'Back to list',
    );
  });

  it('shows an inline error and stays locked for a wrong key', async () => {
    const { admin, element, navigate, submit } = await setup(() => of(null));
    await submit('wrong');

    expect(element.querySelector('.field-error')!.textContent).toContain("doesn't match");
    expect(admin.unlocked()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('ignores a second unlock submit while the first check is still running', async () => {
    const pending = new Subject<AdminRole | null>();
    const { fixture, element, verifySpy, settle } = await setup(() => pending);
    const input = element.querySelector<HTMLInputElement>('input[type="password"]')!;
    input.value = 'right';
    input.dispatchEvent(new Event('input'));
    await settle();

    element.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await settle();
    expect(element.querySelector('button[type="submit"]')!.textContent!.trim()).toBe('Checking...');
    expect(element.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);

    fixture.componentInstance.unlock();
    expect(verifySpy).toHaveBeenCalledOnce();

    pending.next('admin');
    pending.complete();
    await settle();
    expect(verifySpy).toHaveBeenCalledOnce();
  });

  it('stores a valid key and returns to the page the visitor came from', async () => {
    const { admin, verifySpy, navigate, submit } = await setup(
      () => of('admin'),
      '/animals/3/edit',
    );
    await submit('  right  ');

    expect(verifySpy).toHaveBeenCalledWith('right');
    expect(admin.key()).toBe('right');
    expect(navigate).toHaveBeenCalledWith('/animals/3/edit');
  });

  it('ignores return addresses outside the app', async () => {
    const { navigate, submit } = await setup(() => of('admin'), '//evil.example');
    await submit('right');
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it.each([
    ['/extinct/', 'extinct'],
    ['/extinct/12', 'extinct'],
    ['/game/', 'game'],
    ['/game?tab=map', 'game'],
  ] as const)('grants access before opening admin return URL %s', async (path, section) => {
    const { navigate, openSection, submit } = await setup(() => of('admin'), path);
    await submit('right');

    expect(openSection).toHaveBeenCalledWith(section, path);
    expect(openSection).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it.each([
    ['/extinct/', 'extinct'],
    ['/extinct/12', 'extinct'],
    ['/game/', 'game'],
  ] as const)('opens section return URL %s for an already-unlocked admin', async (path, section) => {
    const { navigate, openSection, settle } = await setup(() => of('admin'), path, 'admin');
    await settle();

    expect(openSection).toHaveBeenCalledWith(section, path);
    expect(openSection).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it.each([undefined, '/animals/3/edit', '//example.com/', '/\\example.com', '/a\\b'])(
    'does not open a section for an already-unlocked admin with return URL %s',
    async (path) => {
      const { navigate, openSection } = await setup(() => of('admin'), path, 'admin');

      expect(openSection).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it('shows section grant failure while keeping the admin dashboard available', async () => {
    const { element, navigate, openSection, sectionError } = await setup(
      () => of('admin'),
      '/extinct/',
      'admin',
      true,
    );

    expect(openSection).toHaveBeenCalledWith('extinct', '/extinct/');
    expect(sectionError()).toBe('Could not open the extinct animals section. Try again.');
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Could not open the extinct animals section',
    );
    expect(element.querySelector('app-admin-dashboard')).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not request section access for a tester', async () => {
    const { navigate, openSection } = await setup(() => of('admin'), '/game/', 'tester');

    expect(openSection).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it.each([
    'https://example.com/',
    '//example.com/',
    '/\\example.com',
    '/a\\b',
    'javascript:',
    '/admin',
    '/admin/review',
  ])('rejects unsafe return URL %s', async (path) => {
    const { navigate, openSection, submit } = await setup(() => of('admin'), path);
    await submit('right');

    expect(navigate).toHaveBeenCalledWith('/');
    expect(openSection).not.toHaveBeenCalled();
  });

  it('keeps tester return URLs in Angular routing without granting section access', async () => {
    const { navigate, openSection, submit } = await setup(() => of('tester'), '/game/');
    await submit('right');

    expect(navigate).toHaveBeenCalledWith('/game/');
    expect(openSection).not.toHaveBeenCalled();
  });

  it('asks the visitor to wait after too many attempts', async () => {
    const { element, admin, submit } = await setup(() =>
      throwError(() => new HttpErrorResponse({ status: 429, error: 'Too many requests.' })),
    );
    await submit('guess');
    expect(element.querySelector('.field-error')!.textContent!.trim()).toBe(
      'Too many attempts. Try again in a minute.',
    );
    expect(admin.unlocked()).toBe(false);
  });

  it('explains when the server cannot be reached', async () => {
    const { element, admin, submit } = await setup(() => throwError(() => new Error('down')));
    await submit('right');
    expect(element.querySelector('.field-error')!.textContent).toContain("Couldn't reach");
    expect(admin.unlocked()).toBe(false);
  });

  it('offers a quiet Lock link once unlocked', async () => {
    const { admin, element, settle } = await setup(() => of('admin'));
    admin.set('right', 'admin');
    await settle();

    const lock = element.querySelector<HTMLButtonElement>('.lock')!;
    expect(lock.textContent!.trim()).toBe('Lock');
    expect(element.querySelector('input')).toBeNull();
    lock.click();
    await settle();
    expect(admin.unlocked()).toBe(false);
    expect(element.querySelector('input[type="password"]')).not.toBeNull();
  });

  it('only shows the review link to admins', async () => {
    const { admin, element, settle } = await setup(() => of('admin'));
    expect(element.querySelector('a[href="/admin/review"]')).toBeNull();
    admin.set('right', 'tester');
    await settle();
    expect(element.querySelector('a[href="/admin/review"]')).toBeNull();
    admin.set('right', 'admin');
    await settle();
    expect(element.querySelector('a[href="/admin/review"]')?.textContent).toContain('Review');
  });

  it('sends a tester unlocking the admin page to the list without showing a status page', async () => {
    const { admin, element, navigate, submit } = await setup(() => of('tester'));

    await submit('right');

    expect(admin.role()).toBe('tester');
    expect(navigate).toHaveBeenCalledWith('/');
    expect(element.textContent).not.toContain('Tester access');
    expect(element.querySelector('a[href="/admin/missing"]')).toBeNull();
    expect(element.querySelector('input[type="password"]')).toBeNull();
  });
});
