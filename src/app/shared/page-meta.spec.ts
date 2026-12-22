import { animalPageMeta, absoluteUrl } from './page-meta';

describe('page meta', () => {
  it('builds an absolute URL from a path', () => {
    expect(absoluteUrl('/animals/12', 'https://unusualanimals.duckdns.org')).toBe(
      'https://unusualanimals.duckdns.org/animals/12',
    );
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
    });
  });
});
