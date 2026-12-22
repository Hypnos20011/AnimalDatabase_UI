import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { animalPageMeta, absoluteUrl, applyPageMeta, resetPageMeta } from './page-meta';

describe('page meta', () => {
  it('builds an absolute URL from a path', () => {
    expect(absoluteUrl('/animals/12', 'https://unusualanimals.duckdns.org')).toBe(
      'https://unusualanimals.duckdns.org/animals/12',
    );
  });

  it('keeps an already absolute image URL', () => {
    expect(
      absoluteUrl('https://upload.wikimedia.org/okapi.jpg', 'https://unusualanimals.duckdns.org'),
    ).toBe('https://upload.wikimedia.org/okapi.jpg');
  });

  it('uses the animal name, profile snippet and photo for a share preview', () => {
    expect(
      animalPageMeta({
        commonName: 'Okapi',
        scientificName: 'Okapia johnstoni',
        profile: 'A forest giraffe with zebra stripes on its legs.',
        image: '/media/okapi.webp',
        path: '/animals/12',
        origin: 'https://unusualanimals.duckdns.org',
      }),
    ).toEqual({
      title: 'Okapi · Unusual Animals',
      description: 'A forest giraffe with zebra stripes on its legs.',
      url: 'https://unusualanimals.duckdns.org/animals/12',
      image: 'https://unusualanimals.duckdns.org/media/okapi.webp',
      imageAlt: 'Okapi (Okapia johnstoni)',
      imageWidth: null,
      imageHeight: null,
    });
  });

  it('falls back to a name description and truncates a long profile', () => {
    expect(
      animalPageMeta({
        commonName: '  ',
        scientificName: 'Okapia johnstoni',
        path: '/animals/12',
        origin: 'https://unusualanimals.duckdns.org',
      }),
    ).toMatchObject({
      title: 'Unusual Animals · Unusual Animals',
      description: 'Unusual Animals (Okapia johnstoni) on Unusual Animals.',
    });
    expect(
      animalPageMeta({
        commonName: 'Okapi',
        path: '/animals/12',
        origin: 'https://unusualanimals.duckdns.org',
      }).description,
    ).toBe('Okapi on Unusual Animals.');

    const profile = `${'A forest giraffe with zebra stripes. '.repeat(6)}More text.`;
    const description = animalPageMeta({
      commonName: 'Okapi',
      profile: `  ${profile.replace(/ /g, '  ')}  `,
      path: '/animals/12',
      origin: 'https://unusualanimals.duckdns.org',
    }).description;
    expect(description.endsWith('...')).toBe(true);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(description).not.toContain('  ');
  });

  it('keeps the site image size when an animal has no photo', () => {
    expect(
      animalPageMeta({
        commonName: 'Okapi',
        path: '/animals/12',
        origin: 'https://unusualanimals.duckdns.org',
      }),
    ).toMatchObject({
      image: 'https://unusualanimals.duckdns.org/og-image.png',
      imageWidth: 1200,
      imageHeight: 630,
    });
  });

  it('drops the site image size for an animal photo and restores it afterwards', () => {
    TestBed.configureTestingModule({});
    const title = TestBed.inject(Title);
    const meta = TestBed.inject(Meta);
    meta.updateTag({ property: 'og:image:width', content: '1200' });
    meta.updateTag({ property: 'og:image:height', content: '630' });

    applyPageMeta(
      title,
      meta,
      animalPageMeta({
        commonName: 'Okapi',
        image: '/media/okapi.webp',
        path: '/animals/12',
        origin: 'https://unusualanimals.duckdns.org',
      }),
    );

    expect(meta.getTag('property="og:image:width"')).toBeNull();
    expect(meta.getTag('property="og:image:height"')).toBeNull();

    resetPageMeta(title, meta, 'https://unusualanimals.duckdns.org');

    expect(meta.getTag('property="og:image:width"')?.content).toBe('1200');
    expect(meta.getTag('property="og:image:height"')?.content).toBe('630');
  });
});
