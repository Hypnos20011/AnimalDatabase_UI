import { isImageCreditLookupUrl } from './animal-form-image-credit-url';

describe('isImageCreditLookupUrl', () => {
  it.each([
    'https://commons.wikimedia.org/wiki/File:Animal.jpg',
    'https://www.commons.wikimedia.org/w/index.php?title=File%3AAnimal.jpg',
    'https://openverse.org/image/abc123/',
    'https://www.openverse.org/en/image/abc123/',
    'https://openverse.org/?id=abc123',
  ])('accepts eligible credit lookup URL %s', (value) => {
    expect(isImageCreditLookupUrl(value)).toBe(true);
  });

  it.each([
    'http://commons.wikimedia.org/wiki/File:Animal.jpg',
    'https://commons.wikimedia.org/wiki/Animal',
    'https://openverse.org/search/?q=animal',
    'https://notcommons.wikimedia.org/wiki/File:Animal.jpg',
    'not a URL',
  ])('rejects ineligible credit lookup URL %s', (value) => {
    expect(isImageCreditLookupUrl(value)).toBe(false);
  });
});
