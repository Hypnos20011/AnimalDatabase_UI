import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { AnimalDetail } from './animal-detail';
import { AnimalService } from '../shared/animal.service';
import { AdminKeyService } from '../admin/admin-key.service';
import { Animal } from '../animal-model/animal.model';
import { en } from '../shared/i18n/en';
import { de } from '../shared/i18n/de';
import { fr } from '../shared/i18n/fr';

const base = {
  id: 2,
  commonName: 'Okapi',
  scientificName: null,
  family: null,
  taxonomicClass: null,
  isDomesticated: false,
  lengthMmMin: null,
  lengthMmMax: null,
  wingspanMmMin: null,
  wingspanMmMax: null,
  legSpanMmMin: null,
  legSpanMmMax: null,
  heightMmMin: null,
  heightMmMax: null,
  weightGramsMin: null,
  weightGramsMax: null,
  lifespanMonthsMin: null,
  lifespanMonthsMax: null,
  iucnStatus: null,
  iucnTaxonId: null,
  habitat: null,
  habitatTypes: [],
  rangeRegion: null,
  profile: null,
  sourceUrl: null,
  thumbnailUrl: null,
  status: 'approved',
  submittedBy: 'admin',
  reviewedAt: null,
  reviewNote: null,
  createdAt: '2026-10-08T10:00:00',
  updatedAt: '2026-10-08T10:00:00',
} satisfies Animal;

describe('AnimalDetail source link', () => {
  async function render(sourceUrl: string | null) {
    TestBed.configureTestingModule({
      imports: [AnimalDetail],
      providers: [
        provideRouter([]),
        {
          provide: AnimalService,
          useValue: {
            getById: vi.fn(() => of({ ...base, sourceUrl })),
            getImages: vi.fn(() => of([])),
          },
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
    return fixture.nativeElement as HTMLElement;
  }

  it('shows a localized source link that opens safely in a new tab', async () => {
    const el = await render('https://en.wikipedia.org/wiki/Okapi');
    const link = el.querySelector('.detail-actions a.source') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('https://en.wikipedia.org/wiki/Okapi');
    expect(link.textContent?.trim()).toBe('Source');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });

  it('hides the link when there is no source', async () => {
    expect((await render(null)).querySelector('.detail-actions a.source')).toBeNull();
  });

  it('hides the link when the source is empty', async () => {
    expect((await render('')).querySelector('.detail-actions a.source')).toBeNull();
  });

  it('has the source action key in all languages', () => {
    expect(en['detail.source']).toBe('Source');
    expect(de['detail.source']).toBe('Quelle');
    expect(fr['detail.source']).toBe('Source');
  });
});
