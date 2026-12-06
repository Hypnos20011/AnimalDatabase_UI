import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HorizontalWheelScroll } from './horizontal-wheel-scroll.directive';

@Component({
  standalone: true,
  imports: [HorizontalWheelScroll],
  template: '<div appHorizontalWheel></div>',
})
class WheelHost {}

describe('HorizontalWheelScroll', () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('cleans up the wheel listener on destroy', () => {
    TestBed.configureTestingModule({ imports: [WheelHost] });
    const fixture = TestBed.createComponent(WheelHost);
    const row = fixture.nativeElement.querySelector('div') as HTMLElement;
    Object.defineProperties(row, {
      clientWidth: { configurable: true, value: 100 },
      scrollWidth: { configurable: true, value: 300 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    const wheel = new WheelEvent('wheel', { deltaY: 20, cancelable: true });

    row.dispatchEvent(wheel);

    expect(row.scrollLeft).toBe(20);
    expect(wheel.defaultPrevented).toBe(true);

    fixture.destroy();
    row.scrollLeft = 50;
    const afterDestroy = new WheelEvent('wheel', { deltaY: 20, cancelable: true });
    row.dispatchEvent(afterDestroy);
    expect(row.scrollLeft).toBe(50);
    expect(afterDestroy.defaultPrevented).toBe(false);
  });

  it('restores scroll snap when destroyed during a wheel gesture', () => {
    TestBed.configureTestingModule({ imports: [WheelHost] });
    const fixture = TestBed.createComponent(WheelHost);
    const row = fixture.nativeElement.querySelector('div') as HTMLElement;
    Object.defineProperties(row, {
      clientWidth: { configurable: true, value: 100 },
      scrollWidth: { configurable: true, value: 300 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });

    row.dispatchEvent(new WheelEvent('wheel', { deltaY: 20, cancelable: true }));

    expect(row.style.getPropertyValue('scroll-snap-type')).toBe('none');
    fixture.destroy();
    expect(row.style.getPropertyValue('scroll-snap-type')).toBe('');
    vi.advanceTimersByTime(1000);
    expect(row.style.getPropertyValue('scroll-snap-type')).toBe('');
  });
});
