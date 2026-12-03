export function scrollCardRow(row: HTMLElement, direction: -1 | 1): void {
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  row.scrollBy({
    left: row.clientWidth * 0.8 * direction,
    behavior: reduceMotion ? 'auto' : 'smooth',
  });
}
