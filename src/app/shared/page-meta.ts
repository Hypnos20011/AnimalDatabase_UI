import { Meta, Title } from '@angular/platform-browser';

export const SITE_TITLE = 'Unusual Animals';
export const SITE_DESCRIPTION =
  'A browsable index of the weirdest and most wonderful animals on Earth, from the axolotl to the blobfish.';
export const SITE_IMAGE_PATH = '/og-image.png';
export const SITE_IMAGE_ALT =
  'Unusual Animals: a browsable index of the weirdest and most wonderful animals on Earth';
export const SITE_IMAGE_WIDTH = 1200;
export const SITE_IMAGE_HEIGHT = 630;

export interface PageMeta {
  title: string;
  description: string;
  url: string;
  image: string;
  imageAlt: string;
  imageWidth: number | null;
  imageHeight: number | null;
}

function removeTags(meta: Meta, selector: string): void {
  for (const tag of meta.getTags(selector)) meta.removeTagElement(tag);
}

export function absoluteUrl(pathOrUrl: string, origin = window.location.origin): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return new URL(pathOrUrl, origin).toString();
}

export function applyPageMeta(title: Title, meta: Meta, page: PageMeta): void {
  title.setTitle(page.title);
  meta.updateTag({ name: 'description', content: page.description });
  meta.updateTag({ property: 'og:title', content: page.title });
  meta.updateTag({ property: 'og:description', content: page.description });
  meta.updateTag({ property: 'og:url', content: page.url });
  meta.updateTag({ property: 'og:image', content: page.image });
  meta.updateTag({ property: 'og:image:alt', content: page.imageAlt });
  if (page.imageWidth && page.imageHeight) {
    meta.updateTag({ property: 'og:image:width', content: String(page.imageWidth) });
    meta.updateTag({ property: 'og:image:height', content: String(page.imageHeight) });
  } else {
    removeTags(meta, 'property="og:image:width"');
    removeTags(meta, 'property="og:image:height"');
  }
  meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
}

export function resetPageMeta(title: Title, meta: Meta, origin = window.location.origin): void {
  applyPageMeta(title, meta, {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: absoluteUrl('/', origin),
    image: absoluteUrl(SITE_IMAGE_PATH, origin),
    imageAlt: SITE_IMAGE_ALT,
    imageWidth: SITE_IMAGE_WIDTH,
    imageHeight: SITE_IMAGE_HEIGHT,
  });
}

export function animalPageMeta(options: {
  commonName: string;
  scientificName?: string | null;
  profile?: string | null;
  image?: string | null;
  path: string;
  origin?: string;
}): PageMeta {
  const origin = options.origin ?? window.location.origin;
  const name = options.commonName.trim() || SITE_TITLE;
  const scientific = options.scientificName?.trim();
  const profile = options.profile?.replace(/\s+/g, ' ').trim() ?? '';
  const snippet = profile.length > 160 ? `${profile.slice(0, 157).trimEnd()}...` : profile;
  const description =
    snippet ||
    (scientific ? `${name} (${scientific}) on Unusual Animals.` : `${name} on Unusual Animals.`);
  const customImage = options.image?.trim();
  const image = customImage
    ? absoluteUrl(customImage, origin)
    : absoluteUrl(SITE_IMAGE_PATH, origin);
  return {
    title: `${name} · ${SITE_TITLE}`,
    description,
    url: absoluteUrl(options.path, origin),
    image,
    imageAlt: scientific ? `${name} (${scientific})` : name,
    imageWidth: customImage ? null : SITE_IMAGE_WIDTH,
    imageHeight: customImage ? null : SITE_IMAGE_HEIGHT,
  };
}
