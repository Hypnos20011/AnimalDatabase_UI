import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';
import { LanguageService } from '../shared/i18n/language.service';

function animal(id: number, commonName: string, iucnStatus: string | null): Animal {
  return { id, commonName, taxonomicClass: 'mammal', isDomesticated: false, iucnStatus } as Animal;
}

describe('AnimalsList IUCN badges', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('language', 'en');
    document.documentElement.lang = 'en';
  });

  async function tooltips(animals: Animal[]) {
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(animals)) } },
        { provide: SearchService, useValue: { getTop: vi.fn(() => of([])), record: vi.fn() } },
      ],
    });
    TestBed.inject(LanguageService).setLanguage('en');
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const badges = (fixture.nativeElement as HTMLElement).querySelectorAll('.card-badge');
    return Array.from(badges).map((badge) => badge.textContent?.trim());
  }

  it('shows the full translated status on a card', async () => {
    expect(await tooltips([animal(1, 'Okapi', 'endangered')])).toEqual(['Endangered']);
  });

  it('shows the not evaluated and unknown labels on cards', async () => {
    expect(await tooltips([animal(1, 'Okapi', 'not evaluated'), animal(2, 'Dog', null)])).toEqual([
      'Status unknown',
      'Not evaluated',
    ]);
  });

  it('shows status unknown when there is no status', async () => {
    expect(await tooltips([animal(1, 'Dog', null)])).toEqual(['Status unknown']);
  });
});
