import {
  buildAiTextDraftRequest,
  normalizeDraftName,
  titleFromWikipediaLinkOrName,
} from './ai-draft';

describe('titleFromWikipediaLinkOrName', () => {
  it('decodes article names, replaces underscores, and drops fragments', () => {
    expect(
      titleFromWikipediaLinkOrName(
        'https://en.wikipedia.org/wiki/Blue-footed_Booby%20Bird#Habitat',
      ),
    ).toBe('Blue-footed Booby Bird');
  });

  it('leaves a non-Wikipedia name unchanged apart from trimming', () => {
    expect(titleFromWikipediaLinkOrName('  Shoebill  ')).toBe('Shoebill');
  });

  it('omits a Wikipedia URL without a usable article title', () => {
    expect(titleFromWikipediaLinkOrName('https://en.wikipedia.org/wiki/')).toBeNull();
    expect(titleFromWikipediaLinkOrName('https://en.wikipedia.org/wiki/%E0%A4%A')).toBeNull();
  });

  it.each([
    'https://wikipedia.org/wiki/Okapi',
    'https://en.m.wikipedia.org/wiki/Okapi',
  ])('accepts the Wikipedia host in %s', (value) => {
    expect(titleFromWikipediaLinkOrName(value)).toBe('Okapi');
  });

  it.each([
    'https://evilwikipedia.org/wiki/Okapi',
    'https://en.wikipedia.org.evil.com/wiki/Okapi',
    'https://wikipedia.org.evil.com/wiki/Okapi',
    'https://notwikipedia.org/wiki/Okapi',
    'wikipedia.org/wiki/Okapi',
  ])('rejects a lookalike or malformed Wikipedia value %s', (value) => {
    expect(titleFromWikipediaLinkOrName(value)).toBeNull();
  });
});

describe('buildAiTextDraftRequest', () => {
  it('trims and includes only the fields that are set', () => {
    expect(
      buildAiTextDraftRequest('  Shoebill  ', {
        commonName: '  Shoebill  ',
        scientificName: '  Balaeniceps rex  ',
        taxonomicClass: '  bird  ',
      }),
    ).toEqual({
      name: 'Shoebill',
      commonName: 'Shoebill',
      scientificName: 'Balaeniceps rex',
      taxonomicClass: 'bird',
    });
    expect(buildAiTextDraftRequest('', { commonName: '  ', scientificName: null })).toEqual({});
  });

  it('uses the decoded Wikipedia article title instead of the link', () => {
    expect(
      buildAiTextDraftRequest('https://en.wikipedia.org/wiki/Blue-footed_Booby#Range', {}),
    ).toEqual({ name: 'Blue-footed Booby' });
  });

  it('omits the name when the lookup value is a lookalike Wikipedia URL', () => {
    expect(
      buildAiTextDraftRequest('https://en.wikipedia.org.evil.com/wiki/Okapi', {
        commonName: 'Okapi',
      }),
    ).toEqual({ commonName: 'Okapi' });
  });
});

describe('normalizeDraftName', () => {
  it('ignores case and repeated whitespace', () => {
    expect(normalizeDraftName('  Blue   Footed BOOBY ')).toBe('blue footed booby');
  });
});
