import { scrollCardRow, scrollCardRowWithWheel } from './card-row-scroll';

function setMotionPreference(matches: boolean): () => void {
  const descriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({ matches }) as MediaQueryList,
  });
  return () => {
    if (descriptor) Object.defineProperty(window, 'matchMedia', descriptor);
    else Reflect.deleteProperty(window, 'matchMedia');
  };
}

describe('scrollCardRow', () => {
  it('scrolls by 80 percent of the row using smooth behavior by default', () => {
    const row = { clientWidth: 500, scrollBy: vi.fn() } as unknown as HTMLElement;
    const restore = setMotionPreference(false);

    scrollCardRow(row, 1);

    expect(row.scrollBy).toHaveBeenCalledWith({ left: 400, behavior: 'smooth' });
    restore();
  });

  it('uses immediate scrolling when reduced motion is requested', () => {
    const row = { clientWidth: 250, scrollBy: vi.fn() } as unknown as HTMLElement;
    const restore = setMotionPreference(true);

    scrollCardRow(row, -1);

    expect(row.scrollBy).toHaveBeenCalledWith({ left: -200, behavior: 'auto' });
    restore();
  });
});

describe('scrollCardRowWithWheel', () => {
  function row(scrollLeft = 50, scrollWidth = 300, clientWidth = 100): HTMLElement {
    const element = document.createElement('div');
    Object.defineProperties(element, {
      scrollLeft: { configurable: true, writable: true, value: scrollLeft },
      scrollWidth: { configurable: true, value: scrollWidth },
      clientWidth: { configurable: true, value: clientWidth },
    });
    return element;
  }

  function wheel(deltaY: number, options: WheelEventInit = {}): WheelEvent {
    return new WheelEvent('wheel', { deltaY, cancelable: true, ...options });
  }

  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('maps a vertical wheel to horizontal scrolling and prevents the page scroll', () => {
    const element = row();
    const event = wheel(120);

    scrollCardRowWithWheel(element, event);

    expect(element.scrollLeft).toBe(170);
    expect(event.defaultPrevented).toBe(true);
    expect(element.style.getPropertyValue('scroll-snap-type')).toBe('none');
  });

  it('keeps snap disabled while a burst of small wheel deltas scrolls the row', () => {
    const element = row(0, 1000, 100);

    for (let tick = 0; tick < 15; tick++) {
      const event = wheel(8);
      scrollCardRowWithWheel(element, event);
      expect(event.defaultPrevented).toBe(true);
      expect(element.style.getPropertyValue('scroll-snap-type')).toBe('none');
    }

    expect(element.scrollLeft).toBe(120);
    vi.advanceTimersByTime(99);
    expect(element.style.getPropertyValue('scroll-snap-type')).toBe('none');
    vi.advanceTimersByTime(1);
    expect(element.style.getPropertyValue('scroll-snap-type')).toBe('');
  });

  it('tracks idle restoration timers independently for each row', () => {
    const first = row(0, 1000, 100);
    const second = row(0, 1000, 100);

    scrollCardRowWithWheel(first, wheel(8));
    vi.advanceTimersByTime(50);
    scrollCardRowWithWheel(second, wheel(8));
    vi.advanceTimersByTime(50);

    expect(first.style.getPropertyValue('scroll-snap-type')).toBe('');
    expect(second.style.getPropertyValue('scroll-snap-type')).toBe('none');

    vi.advanceTimersByTime(50);
    expect(second.style.getPropertyValue('scroll-snap-type')).toBe('');
  });

  it('clamps at the end and lets the page scroll on the next tick', () => {
    const element = row(180);
    const first = wheel(50);
    scrollCardRowWithWheel(element, first);
    expect(element.scrollLeft).toBe(200);
    expect(first.defaultPrevented).toBe(true);
    expect(element.style.getPropertyValue('scroll-snap-type')).toBe('none');

    vi.advanceTimersByTime(100);
    expect(element.style.getPropertyValue('scroll-snap-type')).toBe('');

    const next = wheel(50);
    scrollCardRowWithWheel(element, next);
    expect(element.scrollLeft).toBe(200);
    expect(next.defaultPrevented).toBe(false);
    expect(element.style.getPropertyValue('scroll-snap-type')).toBe('');
  });

  it('ignores wheel input at either matching row end without locking snap', () => {
    const atStart = row(0);
    const backwards = wheel(-8);
    scrollCardRowWithWheel(atStart, backwards);
    expect(backwards.defaultPrevented).toBe(false);
    expect(atStart.style.getPropertyValue('scroll-snap-type')).toBe('');

    const atEnd = row(200);
    const forwards = wheel(8);
    scrollCardRowWithWheel(atEnd, forwards);
    expect(forwards.defaultPrevented).toBe(false);
    expect(atEnd.style.getPropertyValue('scroll-snap-type')).toBe('');
  });

  it('leaves a row without horizontal overflow alone', () => {
    const element = row(0, 100, 100);
    const event = wheel(20);

    scrollCardRowWithWheel(element, event);

    expect(element.scrollLeft).toBe(0);
    expect(event.defaultPrevented).toBe(false);
    expect(element.style.getPropertyValue('scroll-snap-type')).toBe('');
  });

  it.each([{ shiftKey: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }])(
    'ignores modified wheel input $shiftKey$ctrlKey$metaKey$altKey',
    (modifier) => {
      const element = row();
      const event = wheel(20, modifier);

      scrollCardRowWithWheel(element, event);

      expect(element.scrollLeft).toBe(50);
      expect(event.defaultPrevented).toBe(false);
      expect(element.style.getPropertyValue('scroll-snap-type')).toBe('');
    },
  );

  it('ignores a horizontally dominant wheel and converts line and page deltas', () => {
    const element = row();
    const horizontal = wheel(20, { deltaX: 30 });
    scrollCardRowWithWheel(element, horizontal);
    expect(element.scrollLeft).toBe(50);
    expect(horizontal.defaultPrevented).toBe(false);
    expect(element.style.getPropertyValue('scroll-snap-type')).toBe('');

    const line = wheel(2, { deltaMode: WheelEvent.DOM_DELTA_LINE });
    scrollCardRowWithWheel(element, line);
    expect(element.scrollLeft).toBe(82);
    expect(line.defaultPrevented).toBe(true);

    const page = wheel(1, { deltaMode: WheelEvent.DOM_DELTA_PAGE });
    scrollCardRowWithWheel(element, page);
    expect(element.scrollLeft).toBe(182);
    expect(page.defaultPrevented).toBe(true);
  });

  it('scrolls instantly even when reduced motion is requested', () => {
    const element = row();
    const restore = setMotionPreference(true);
    const event = wheel(12);

    scrollCardRowWithWheel(element, event);

    expect(element.scrollLeft).toBe(62);
    expect(event.defaultPrevented).toBe(true);
    restore();
  });
});
