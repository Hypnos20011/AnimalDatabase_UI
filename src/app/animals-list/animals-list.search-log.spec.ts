import { TestBed } from '@angular/core/testing';
import { provideLockedAdmin } from './animals-list-test-support';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AnimalsList } from './animals-list';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { Animal } from '../animal-model/animal.model';

const suggestionAnimals = [
  { ...searchAnimal(1, 'Lion', 'Panthera leo') },
  { ...searchAnimal(2, 'Tiger', 'Panthera tigris') },
];

function searchAnimal(id: number, commonName: string, scientificName: string): Animal {
  return {
    id,
    commonName,
    scientificName,
    status: 'approved',
    habitatTypes: [],
  } as unknown as Animal;
}

describe('AnimalsList search log', () => {
  it('keeps opening animals when the search log is rate limited', async () => {
    const tooMany = new HttpErrorResponse({ status: 429, error: 'Too many requests.' });
    const searchService = {
      getTop: vi.fn(() => of([])),
      record: vi.fn(() => throwError(() => tooMany)),
    };
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of([])) } },
        { provide: SearchService, useValue: searchService },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(() => fixture.componentInstance.selectAnimal({ id: 7 } as Animal)).not.toThrow();
    fixture.detectChanges();

    expect(searchService.record).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/animals', 7]);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Too many');
  });

  it('supports keyboard selection and leaves unhighlighted Enter on the list', async () => {
    const searchService = { getTop: vi.fn(() => of([])), record: vi.fn(() => of(undefined)) };
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(suggestionAnimals)) } },
        { provide: SearchService, useValue: searchService },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector<HTMLInputElement>('input.search')!;
    input.focus();
    input.value = 'pan';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    const options = element.querySelectorAll<HTMLElement>('[role="option"]');
    expect(options).toHaveLength(2);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    fixture.detectChanges();
    expect(input.getAttribute('aria-activedescendant')).toBe(options[0].id);

    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    expect(searchService.record).toHaveBeenCalledWith('pan', 1);
    expect(navigate).toHaveBeenCalledWith(['/animals', 1]);

    const callCount = navigate.mock.calls.length;
    input.focus();
    input.value = 'pan';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
    expect(navigate).toHaveBeenCalledTimes(callCount);
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('records a search when a list tile is opened after a query', async () => {
    const searchService = { getTop: vi.fn(() => of([])), record: vi.fn(() => of(undefined)) };
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of(suggestionAnimals)) } },
        { provide: SearchService, useValue: searchService },
      ],
    });
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.query.set('lion');
    fixture.detectChanges();

    const card = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '.list-tile app-animal-card',
    );
    expect(card).not.toBeNull();
    card!.click();

    expect(searchService.record).toHaveBeenCalledWith('lion', 1);
  });
});
