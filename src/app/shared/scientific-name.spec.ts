import { shouldShowScientificName } from './scientific-name';

describe('shouldShowScientificName', () => {
  it('hides equal names regardless of case, surrounding whitespace, or repeated spaces', () => {
    expect(shouldShowScientificName(' Snow leopard ', 'snow   LEOPARD')).toBe(false);
  });

  it('shows a distinct scientific name', () => {
    expect(shouldShowScientificName('Snow leopard', 'Panthera uncia')).toBe(true);
  });

  it.each([null, undefined, '', '  \t '])(
    'hides an empty scientific name (%s)',
    (scientificName) => {
      expect(shouldShowScientificName('Snow leopard', scientificName)).toBe(false);
    },
  );
});
