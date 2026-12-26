export function isImageCreditLookupUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;

    const host = url.hostname.toLowerCase();
    if (host === 'commons.wikimedia.org' || host === 'www.commons.wikimedia.org') {
      return (
        /^\/wiki\/file(?::|%3a)/i.test(url.pathname) ||
        (url.pathname.toLowerCase() === '/w/index.php' &&
          /^file:/i.test(url.searchParams.get('title') ?? ''))
      );
    }

    if (host === 'openverse.org' || host === 'www.openverse.org') {
      return (
        /^\/(?:[^/]+\/)?image\/[^/]+\/?$/i.test(url.pathname) ||
        !!url.searchParams.get('id')?.trim()
      );
    }
  } catch {}

  return false;
}
