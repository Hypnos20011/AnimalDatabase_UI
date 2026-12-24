import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Animal } from '../animal-model/animal.model';
import { HomeExplore } from './home-explore';
import type { ThemeCard } from './theme-row';

function card(id: number, commonName: string, badge: string): ThemeCard {
  return {
    animal: { id, commonName, thumbnailUrl: null } as Animal,
    badge,
    line: `${commonName} fact.`,
  };
}

describe('HomeExplore', () => {
  it('switches the active compact list, stat, fact and See all link with mouse and arrow keys', async () => {
    TestBed.configureTestingModule({ imports: [HomeExplore], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(HomeExplore);
    (fixture.nativeElement as HTMLElement).style.display = 'block';
    fixture.componentRef.setInput('tinyCards', [card(1, 'Tiny animal', 'Up to 8 mm')]);
    fixture.componentRef.setInput('longestCards', [
      card(2, 'Long-lived animal', 'Up to 500 years'),
    ]);
    fixture.componentRef.setInput('tinyUrl', '/collections/tiny');
    fixture.componentRef.setInput('longestUrl', '/collections/longest');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const tabs = element.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(element.querySelectorAll('app-animal-row')).toHaveLength(1);
    expect(element.querySelector('.collection-stat')?.textContent?.trim()).toBe('Up to 8 mm');
    expect(element.querySelector('.collection-line')?.textContent?.trim()).toBe(
      'Tiny animal fact.',
    );
    expect(element.querySelector('.see-all')?.getAttribute('href')).toBe('/collections/tiny');

    const arrow = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    });
    tabs[0].dispatchEvent(arrow);
    fixture.detectChanges();

    expect(arrow.defaultPrevented).toBe(true);
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);
    expect(element.querySelector('.collection-name')?.textContent?.trim()).toBe(
      'Long-lived animal',
    );
    expect(element.querySelector('.see-all')?.getAttribute('href')).toBe('/collections/longest');
  });

  it('falls back to the populated collection when the selected tab has no cards', async () => {
    TestBed.configureTestingModule({ imports: [HomeExplore], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(HomeExplore);
    fixture.componentRef.setInput('tinyCards', []);
    fixture.componentRef.setInput('longestCards', [
      card(2, 'Long-lived animal', 'Up to 500 years'),
    ]);
    fixture.componentRef.setInput('tinyUrl', '/collections/tiny');
    fixture.componentRef.setInput('longestUrl', '/collections/longest');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const tabs = element.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs[0].getAttribute('aria-selected')).toBe('false');
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(element.querySelector('.collection-name')?.textContent?.trim()).toBe(
      'Long-lived animal',
    );
    expect(element.querySelector('.see-all')?.getAttribute('href')).toBe('/collections/longest');

    fixture.componentRef.setInput('tinyCards', [card(1, 'Tiny animal', 'Up to 8 mm')]);
    fixture.componentRef.setInput('longestCards', []);
    fixture.detectChanges();
    tabs[1].click();
    fixture.detectChanges();

    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].getAttribute('aria-selected')).toBe('false');
    expect(element.querySelector('.collection-name')?.textContent?.trim()).toBe('Tiny animal');
    expect(element.querySelector('.see-all')?.getAttribute('href')).toBe('/collections/tiny');
  });
});
