export function scrollCardRow(row: HTMLElement, direction: -1 | 1): void {
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  row.scrollBy({
    left: row.clientWidth * 0.8 * direction,
    behavior: reduceMotion ? 'auto' : 'smooth',
  });
}

export function scrollCardRowWithWheel(row: HTMLElement, event: WheelEvent): void {
  const maxScroll = row.scrollWidth - row.clientWidth;
  if (maxScroll <= 1 || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;

  const toPixels = (delta: number) => {
    if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) return delta * 16;
    if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) return delta * row.clientWidth;
    return delta;
  };
  const deltaX = toPixels(event.deltaX);
  const deltaY = toPixels(event.deltaY);
  if (Math.abs(deltaX) >= Math.abs(deltaY) || deltaY === 0) return;

  const current = Math.max(0, Math.min(maxScroll, row.scrollLeft));
  if (deltaY > 0 && current >= maxScroll - 1) return;
  if (deltaY < 0 && current <= 1) return;

  const next = Math.max(0, Math.min(maxScroll, current + deltaY));
  if (next === current) return;
  row.scrollLeft = next;
  event.preventDefault();
}
