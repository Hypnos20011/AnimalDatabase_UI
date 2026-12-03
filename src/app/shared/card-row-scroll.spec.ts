import { scrollCardRow } from './card-row-scroll';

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
