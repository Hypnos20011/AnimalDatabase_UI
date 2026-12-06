import { TestBed } from '@angular/core/testing';
import { Animal } from '../../animal-model/animal.model';
import { LanguageService } from '../i18n/language.service';
import { AnimalSearchBox } from './animal-search-box';

const animals = [
  {
    id: 1,
    commonName: 'Lion',
    scientificName: 'Panthera leo',
    thumbnailUrl: 'https://example.test/lion.jpg',
  },
  {
    id: 2,
    commonName: 'Tiger',
    scientificName: 'Panthera tigris',
    thumbnailUrl: null,
  },
] as Animal[];

function keyEvent(key: string): KeyboardEvent {
  return new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
}

describe('AnimalSearchBox', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
  });

  afterEach(() => {
    TestBed.inject(LanguageService).setLanguage('en');
    localStorage.clear();
    document.documentElement.lang = '';
  });

  async function setup() {
    TestBed.configureTestingModule({ imports: [AnimalSearchBox] });
    const fixture = TestBed.createComponent(AnimalSearchBox);
    fixture.componentRef.setInput('inputLabel', 'Search animals');
    fixture.componentRef.setInput('placeholder', 'Search name...');
    fixture.componentRef.setInput('suggestions', animals);
    fixture.componentRef.setInput('hint', 'Use slash to focus');
    fixture.componentRef.setInput('ariaKeyshortcuts', '/');
    fixture.componentRef.setInput('title', 'Use slash to focus');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector<HTMLInputElement>('input.search')!;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
    };
    const options = element.querySelectorAll<HTMLLIElement>('.suggestions li');
    const option = (index = 0) => options[index];
    return { fixture, box: fixture.componentInstance, element, input, type, option };
  }

  it('opens after two characters and exposes the live suggestion count', async () => {
    const { fixture, element, input, type } = await setup();
    const listbox = element.querySelector<HTMLElement>('[role="listbox"]')!;

    expect(input.getAttribute('aria-label')).toBe('Search animals');
    expect(input.getAttribute('aria-keyshortcuts')).toBe('/');
    expect(input.getAttribute('title')).toBe('Use slash to focus');
    expect(input.getAttribute('aria-describedby')).toBeTruthy();

    input.focus();
    type(' p ');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(listbox.hidden).toBe(true);

    type('  pan  ');
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(listbox.hidden).toBe(false);
    expect(listbox.id).toBe(input.getAttribute('aria-controls'));
    expect(element.querySelectorAll('[role="option"]')).toHaveLength(2);
    expect(element.querySelector('[aria-live="polite"]')?.textContent?.trim()).toBe(
      '2 suggestions available',
    );

    TestBed.inject(LanguageService).setLanguage('de');
    fixture.detectChanges();
    expect(element.querySelector('[aria-live="polite"]')?.textContent?.trim()).toBe(
      '2 Vorschläge verfügbar',
    );
  });

  it('wraps arrow keys, scrolls the active option and updates ARIA state', async () => {
    const { fixture, element, input, type, option } = await setup();
    type('pan');
    const scrollIntoView = vi.fn();
    Object.defineProperty(option(0), 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });

    const down = keyEvent('ArrowDown');
    input.dispatchEvent(down);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(down.defaultPrevented).toBe(true);
    expect(input.getAttribute('aria-activedescendant')).toBe(option(0).id);
    expect(option(0).getAttribute('aria-selected')).toBe('true');
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });

    input.dispatchEvent(keyEvent('ArrowUp'));
    fixture.detectChanges();
    expect(input.getAttribute('aria-activedescendant')).toBe(option(1).id);
    expect(element.querySelector('[aria-selected="true"]')?.textContent).toContain('Tiger');
  });

  it('keeps focus during pointer selection and emits the chosen animal', async () => {
    const { fixture, box, input, type, option } = await setup();
    const chosen = vi.fn();
    box.suggestionChosen.subscribe(chosen);
    input.focus();
    type('pan');

    const pointerDown = new Event('pointerdown', { bubbles: true, cancelable: true });
    option(1).dispatchEvent(pointerDown);
    expect(pointerDown.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(input);

    option(1).click();
    fixture.detectChanges();
    expect(chosen).toHaveBeenCalledWith(animals[1]);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.getAttribute('aria-activedescendant')).toBeNull();
  });

  it('selects with Enter or submits when no option is highlighted', async () => {
    const { fixture, box, input, type, option } = await setup();
    const chosen = vi.fn();
    const submitted = vi.fn();
    box.suggestionChosen.subscribe(chosen);
    box.submitted.subscribe(submitted);
    type('pan');

    input.dispatchEvent(keyEvent('ArrowDown'));
    const select = keyEvent('Enter');
    input.dispatchEvent(select);
    fixture.detectChanges();
    expect(select.defaultPrevented).toBe(true);
    expect(chosen).toHaveBeenCalledWith(animals[0]);
    expect(submitted).not.toHaveBeenCalled();

    input.dispatchEvent(new FocusEvent('focus'));
    const submit = keyEvent('Enter');
    input.dispatchEvent(submit);
    fixture.detectChanges();
    expect(submit.defaultPrevented).toBe(false);
    expect(submitted).toHaveBeenCalledWith('pan');
    expect(option(0)).toBeTruthy();
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes on Escape, focus leaving, and a document pointerdown outside', async () => {
    const { fixture, element, input, type } = await setup();
    type('pan');

    const documentKeydown = vi.fn();
    document.addEventListener('keydown', documentKeydown);
    const escapeWithoutHighlight = keyEvent('Escape');
    input.dispatchEvent(escapeWithoutHighlight);
    fixture.detectChanges();
    expect(escapeWithoutHighlight.defaultPrevented).toBe(true);
    expect(documentKeydown).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-expanded')).toBe('false');

    const escapeWhenClosed = keyEvent('Escape');
    input.dispatchEvent(escapeWhenClosed);
    expect(escapeWhenClosed.defaultPrevented).toBe(false);
    expect(documentKeydown).toHaveBeenCalledOnce();

    input.focus();
    type('pan');
    input.dispatchEvent(keyEvent('ArrowDown'));
    documentKeydown.mockClear();
    const escapeWithHighlight = keyEvent('Escape');
    input.dispatchEvent(escapeWithHighlight);
    fixture.detectChanges();
    expect(escapeWithHighlight.defaultPrevented).toBe(true);
    expect(documentKeydown).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    document.removeEventListener('keydown', documentKeydown);

    input.focus();
    type('pan');
    input.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }),
    );
    fixture.detectChanges();
    expect(input.getAttribute('aria-expanded')).toBe('false');

    input.focus();
    type('pan');
    fixture.detectChanges();
    await fixture.whenStable();
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('[role="listbox"]')?.getAttribute('hidden')).not.toBeNull();
    outside.remove();
  });

  it('exposes focus and select for keyboard shortcuts', async () => {
    const { box, input } = await setup();
    const focus = vi.spyOn(input, 'focus');
    const select = vi.spyOn(input, 'select');

    box.focus();
    box.select();

    expect(focus).toHaveBeenCalledOnce();
    expect(select).toHaveBeenCalledOnce();
  });
});
