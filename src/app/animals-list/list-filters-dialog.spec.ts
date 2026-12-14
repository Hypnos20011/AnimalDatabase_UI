import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalService } from '../shared/animal.service';
import { SearchService } from './search.service';
import { AnimalsList } from './animals-list';
import { provideLockedAdmin } from './animals-list-test-support';

const animal = {
  id: 21,
  commonName: 'Savanna elephant',
  scientificName: 'Loxodonta africana',
  family: 'Elephantidae',
  taxonomicClass: 'mammal',
  lengthMmMin: 15000,
  lengthMmMax: 18000,
  weightGramsMin: 3000000,
  weightGramsMax: 5000000,
  lifespanMonthsMin: null,
  lifespanMonthsMax: null,
  iucnStatus: 'endangered',
  habitat: 'savanna',
  habitatTypes: ['savanna'],
  rangeRegion: null,
  dangerLevel: null,
  activityPattern: null,
  skittishness: null,
  handlingOk: null,
  rangeKind: null,
  profile: null,
  thumbnailUrl: null,
  createdAt: '2026-10-08T10:00:00',
  updatedAt: '2026-10-08T10:00:00',
} as unknown as Animal;

describe('ListFiltersDialog focus and dismissal', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  async function render() {
    TestBed.configureTestingModule({
      imports: [AnimalsList],
      providers: [
        provideLockedAdmin(),
        provideRouter([]),
        { provide: AnimalService, useValue: { getAll: vi.fn(() => of([animal])) } },
        {
          provide: SearchService,
          useValue: { getTop: vi.fn(() => of([])), record: vi.fn(() => of(undefined)) },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnimalsList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  async function settle(fixture: Awaited<ReturnType<typeof render>>['fixture']): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('starts in the dialog, traps Tab navigation and returns focus after Escape', async () => {
    const { fixture, element } = await render();
    const filtersButton = element.querySelector<HTMLButtonElement>('.filter-toggle')!;
    filtersButton.click();
    await settle(fixture);

    const dialog = element.querySelector<HTMLElement>('.modal[role="dialog"]')!;
    const first = dialog.querySelector<HTMLButtonElement>('.close')!;
    const last = dialog.querySelector<HTMLButtonElement>('.modal-footer .apply')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(first);

    const shiftTab = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    dialog.dispatchEvent(shiftTab);
    expect(shiftTab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(last);

    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    dialog.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle(fixture);
    expect(element.querySelector('.modal')).toBeNull();
    expect(document.activeElement).toBe(filtersButton);
  });

  it('closes on a backdrop click and restores focus to the filter control', async () => {
    const { fixture, element } = await render();
    const filtersButton = element.querySelector<HTMLButtonElement>('.filter-toggle')!;
    filtersButton.click();
    await settle(fixture);
    element.querySelector<HTMLElement>('.modal-backdrop')!.click();
    await settle(fixture);

    expect(element.querySelector('.modal')).toBeNull();
    expect(document.activeElement).toBe(filtersButton);
  });

  it('does not render a Type or Wild only filter', async () => {
    const { fixture, element } = await render();
    element.querySelector<HTMLButtonElement>('.filter-toggle')!.click();
    await settle(fixture);

    const labels = Array.from(element.querySelectorAll('.modal .chip-label')).map((label) =>
      label.textContent?.trim(),
    );
    expect(labels).not.toContain('Type:');
    expect(element.querySelector('.modal')?.textContent).not.toContain('Wild only');
  });
});
