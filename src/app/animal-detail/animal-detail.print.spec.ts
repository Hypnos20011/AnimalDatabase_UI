import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { AnimalDetail } from './animal-detail';
import { AnimalService } from '../shared/animal.service';
import { Animal } from '../animal-model/animal.model';
import { AdminKeyService } from '../admin/admin-key.service';

const okapi = {
  id: 2,
  commonName: 'Okapi',
  scientificName: 'Okapia johnstoni',
  family: 'Giraffidae',
  taxonomicClass: 'mammal',
  isDomesticated: false,
  lengthMmMin: null,
  lengthMmMax: null,
  heightMmMin: null,
  heightMmMax: null,
  weightGramsMin: null,
  weightGramsMax: null,
  lifespanMonthsMin: null,
  lifespanMonthsMax: null,
  iucnStatus: 'endangered',
  habitat: null,
  habitatTypes: [],
  rangeRegion: null,
  profile: null,
  thumbnailUrl: null,
  createdAt: '2026-10-08T10:00:00',
  updatedAt: '2026-10-08T10:00:00',
} as unknown as Animal;

describe('AnimalDetail print button', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  async function setup() {
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        {
          provide: AnimalService,
          useValue: { getById: vi.fn(() => of(okapi)), getImages: vi.fn(() => of([])) },
        },
        {
          provide: AdminKeyService,
          useValue: { key: signal(null), unlocked: signal(false), role: signal('none') },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const button = () => element.querySelector<HTMLButtonElement>('.detail-actions .print-toggle')!;
    return { fixture, element, button };
  }

  it('renders an accessible print button at the end of the action row', async () => {
    const { element, button } = await setup();

    const toggles = element.querySelectorAll('.detail-actions button');
    expect(toggles[0].classList).toContain('compare-toggle');
    expect(toggles[1].classList).toContain('share-toggle');
    expect(toggles[2].classList).toContain('favorite-toggle');
    expect(toggles[3]).toBe(button());
    expect(button().getAttribute('type')).toBe('button');
    expect(button().getAttribute('aria-label')).toBe('Print Okapi');
    expect(button().getAttribute('title')).toBe('Print Okapi');
  });

  it('orders compare, share, favorite and print in the action row', async () => {
    const { element, button } = await setup();

    const actions = element.querySelector('.detail-actions')!;
    const buttons = actions.querySelectorAll('button');
    expect(buttons.length).toBe(4);
    expect(buttons[0].classList).toContain('compare-toggle');
    expect(buttons[1].classList).toContain('share-toggle');
    expect(buttons[2].classList).toContain('favorite-toggle');
    expect(buttons[3]).toBe(button());
  });

  it('opens the browser print dialog when clicked', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const { button } = await setup();

    button().click();

    expect(print).toHaveBeenCalledTimes(1);
  });

  it('uses German labels', async () => {
    localStorage.setItem('language', 'de');
    const { button } = await setup();

    expect(button().getAttribute('aria-label')).toBe('Okapi drucken');
    expect(button().getAttribute('title')).toBe('Okapi drucken');
  });

  it('uses French labels', async () => {
    localStorage.setItem('language', 'fr');
    const { button } = await setup();

    expect(button().getAttribute('aria-label')).toBe('Imprimer Okapi');
  });
});
