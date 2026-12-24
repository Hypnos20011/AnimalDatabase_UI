import { themeForSlug, tinyMeasureForQuery } from './themes';

describe('collection themes', () => {
  it.each(['at-risk', 'tiny', 'longest'] as const)('resolves the %s theme slug', (slug) => {
    expect(themeForSlug(slug)?.slug).toBe(slug);
  });

  it.each(['nope', 'constructor', 'toString', '__proto__'])(
    'rejects the unknown or inherited slug %s',
    (slug) => {
      expect(themeForSlug(slug)).toBeUndefined();
    },
  );

  it('falls back to body length for an unknown tiny measure', () => {
    expect(tinyMeasureForQuery(undefined).queryValue).toBe('length');
    expect(tinyMeasureForQuery('foo').queryValue).toBe('length');
    expect(tinyMeasureForQuery('wingspan').queryValue).toBe('wingspan');
  });
});
