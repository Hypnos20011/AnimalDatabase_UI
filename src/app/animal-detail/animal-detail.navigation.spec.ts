import { signal } from '@angular/core';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Navigation, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AdminKeyService } from '../admin/admin-key.service';
import { AnimalService } from '../shared/animal.service';
import { AnimalDetail } from './animal-detail';

const animal = { id: 5, commonName: 'Okapi', status: 'approved' } as unknown as Animal;

describe('AnimalDetail list navigation', () => {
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
    const back = vi.spyOn(location, 'back');
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '5');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { router, navigate, back, detail: fixture.componentInstance };
  }

  it('opens the animals list when there is a previous in-app navigation', async () => {
    const { router, navigate, back, detail } = await setup();
    Object.defineProperty(router, 'lastSuccessfulNavigation', {
      configurable: true,
      value: signal({ previousNavigation: {} } as unknown as Navigation),
    });

    detail.onClose();

    expect(navigate).toHaveBeenCalledWith(['/animals']);
    expect(back).not.toHaveBeenCalled();
  });

  it('opens the animals list after navigating between animal details', async () => {
    const { router, navigate, back, detail } = await setup();
    Object.defineProperty(router, 'lastSuccessfulNavigation', {
      configurable: true,
      value: signal({
        previousNavigation: { finalUrl: router.parseUrl('/animals/2') },
      } as unknown as Navigation),
    });

    detail.onClose();

    expect(navigate).toHaveBeenCalledWith(['/animals']);
    expect(back).not.toHaveBeenCalled();
  });

  it('opens the animals list when there is no previous in-app navigation', async () => {
    const { navigate, back, detail } = await setup();

    detail.onClose();

    expect(navigate).toHaveBeenCalledWith(['/animals']);
    expect(back).not.toHaveBeenCalled();
  });
});
