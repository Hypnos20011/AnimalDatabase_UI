import { isImageCreditLookupUrl } from './animal-form-image-credit-url';

describe('isImageCreditLookupUrl', () => {
  it.each([
    'https://commons.wikimedia.org/wiki/File:Animal.jpg',
    'https://commons.wikimedia.org/wiki/File%3AAnimal.jpg',
    'https://commons.wikimedia.org/wiki/file:Animal.jpg',
    'https://www.commons.wikimedia.org/w/index.php?title=File%3AAnimal.jpg',
    'https://commons.wikimedia.org/w/index.php?title=file:Animal.jpg',
    'https://openverse.org/image/abc123/',
    'https://www.openverse.org/en/image/abc123/',
    'https://openverse.org/?id=abc123',
  ])('accepts eligible credit lookup URL %s', (value) => {
    expect(isImageCreditLookupUrl(value)).toBe(true);
  });

  it.each([
    'http://commons.wikimedia.org/wiki/File:Animal.jpg',
    'https://commons.wikimedia.org/wiki/Animal',
    'https://en.wikipedia.org/wiki/File:Animal.jpg',
    'https://commons.wikimedia.org/w/index.php?title=Okapi',
    'https://commons.wikimedia.org/w/index.php',
    'https://openverse.org/search/?q=animal',
    'https://openverse.org/?id=',
    'https://openverse.org/?id=%20',
    'https://images.openverse.org/example.jpg',
    'https://notcommons.wikimedia.org/wiki/File:Animal.jpg',
    'https://commons.wikimedia.org.evil.com/wiki/File:Animal.jpg',
    'https://openverse.org.evil.com/image/abc123',
    'http://openverse.org/image/abc123/',
    'not a URL',
  ])('rejects ineligible credit lookup URL %s', (value) => {
    expect(isImageCreditLookupUrl(value)).toBe(false);
  });
});
