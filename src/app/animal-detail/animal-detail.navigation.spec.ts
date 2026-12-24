import { signal } from '@angular/core';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AdminKeyService } from '../admin/admin-key.service';
import { AnimalService } from '../shared/animal.service';
import { BackToOriginService } from '../shared/back-to-origin.service';
import { AnimalDetail } from './animal-detail';

const animal = { id: 5, commonName: 'Okapi', status: 'approved' } as unknown as Animal;

describe('AnimalDetail list navigation', () => {
  afterEach(() => {
    localStorage.clear();
  });

  async function setup() {
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        {
          provide: AnimalService,
          useValue: { getById: vi.fn(() => of(animal)), getImages: vi.fn(() => of([])) },
        },
        {
          provide: AdminKeyService,
          useValue: {
            key: signal<string | null>(null),
            unlocked: signal(false),
            role: signal('none'),
          },
        },
      ],
    });
    const router = TestBed.inject(Router);
    const location = TestBed.inject(Location);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const back = vi.spyOn(location, 'back');
    const backToOrigin = TestBed.inject(BackToOriginService);
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '5');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return {
      router,
      navigate,
      navigateByUrl,
      back,
      backToOrigin,
      detail: fixture.componentInstance,
    };
  }

  it('returns to home when there is no recorded origin', async () => {
    const { navigate, navigateByUrl, back, detail } = await setup();

    detail.onClose();

    expect(navigate).toHaveBeenCalledWith(['/']);
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(detail.backLabel()).toBe('Back to home');
    expect(back).not.toHaveBeenCalled();
  });

  it('returns to home when home is the recorded origin', async () => {
    const { navigate, back, backToOrigin, detail } = await setup();
    backToOrigin.origin.set('/');

    detail.onClose();

    expect(navigate).toHaveBeenCalledWith(['/']);
    expect(detail.backLabel()).toBe('Back to home');
    expect(back).not.toHaveBeenCalled();
  });

  it('preserves a home fragment when returning to its origin', async () => {
    const { router, navigate, navigateByUrl, back, backToOrigin, detail } = await setup();
    backToOrigin.origin.set('/#regions');

    detail.onClose();

    expect(navigate).not.toHaveBeenCalled();
    expect(router.serializeUrl(navigateByUrl.mock.calls[0][0] as UrlTree)).toBe('/#regions');
    expect(detail.backLabel()).toBe('Back to home');
    expect(back).not.toHaveBeenCalled();
  });

  it.each(['/kinds', '/habitats'] as const)('returns to the %s browse page', async (origin) => {
    const { router, navigate, navigateByUrl, back, backToOrigin, detail } = await setup();
    backToOrigin.origin.set(origin);

    detail.onClose();

    expect(navigate).not.toHaveBeenCalled();
    expect(router.serializeUrl(navigateByUrl.mock.calls[0][0] as UrlTree)).toBe(origin);
    expect(back).not.toHaveBeenCalled();
  });

  it('returns to the animals list and keeps its query params', async () => {
    const { router, navigate, navigateByUrl, back, backToOrigin, detail } = await setup();
    backToOrigin.origin.set('/animals?class=bird');

    detail.onClose();

    expect(navigate).not.toHaveBeenCalled();
    expect(router.serializeUrl(navigateByUrl.mock.calls[0][0] as UrlTree)).toBe(
      '/animals?class=bird',
    );
    expect(detail.backLabel()).toBe('Back to list');
    expect(back).not.toHaveBeenCalled();
  });

  it('returns to a collection with its English title', async () => {
    const { router, navigate, navigateByUrl, back, backToOrigin, detail } = await setup();
    const originUrl = '/collections/tiny?source=home#top';
    backToOrigin.origin.set(originUrl);

    detail.onClose();

    expect(navigate).not.toHaveBeenCalled();
    expect(navigateByUrl).toHaveBeenCalledTimes(1);
    expect(router.serializeUrl(navigateByUrl.mock.calls[0][0] as UrlTree)).toBe(originUrl);
    expect(detail.backLabel()).toBe('Back to Tiny ones');

    expect(back).not.toHaveBeenCalled();
  });

  it('returns to a different collection with its translated home title', async () => {
    const { backToOrigin, detail } = await setup();
    backToOrigin.origin.set('/collections/at-risk');

    expect(detail.backLabel()).toBe('Back to Most at risk');
  });

  it('returns to quiz and compare, preserving compare query params', async () => {
    const { router, navigate, navigateByUrl, back, backToOrigin, detail } = await setup();

    backToOrigin.origin.set('/quiz');
    detail.onClose();
    expect(router.serializeUrl(navigateByUrl.mock.calls[0][0] as UrlTree)).toBe('/quiz');
    expect(detail.backLabel()).toBe('Back to the quiz');

    navigateByUrl.mockClear();
    backToOrigin.origin.set('/compare?ids=1,2');
    detail.onClose();
    expect(router.serializeUrl(navigateByUrl.mock.calls[0][0] as UrlTree)).toBe('/compare?ids=1,2');
    expect(detail.backLabel()).toBe('Back to compare');
    expect(navigate).not.toHaveBeenCalled();
    expect(back).not.toHaveBeenCalled();
  });

  it('uses a generic label for other recorded destinations', async () => {
    const { backToOrigin, detail } = await setup();
    backToOrigin.origin.set('/stats?class=bird');

    expect(detail.backLabel()).toBe('Back');
  });
});
