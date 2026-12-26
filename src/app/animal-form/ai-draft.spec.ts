import {
  buildAiDraftApplication,
  buildAiTextDraftRequest,
  hasExistingDraftProfile,
  normalizeDraftName,
  safeAiDraftSources,
  titleFromWikipediaLinkOrName,
} from './ai-draft';
import type { AiTextDraft } from '../animal-model/ai-text-draft.model';

function draftResponse(overrides: Partial<AiTextDraft> = {}): AiTextDraft {
  return {
    profile: 'A profile.',
    funFact: 'A fun fact.',
    commonName: null,
    scientificName: null,
    sources: [],
    noGoodSources: false,
    message: null,
    warnings: [],
    dangerLevel: null,
    activityPattern: null,
    skittishness: null,
    handlingOk: null,
    ...overrides,
  };
}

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

  it.each(['https://wikipedia.org/wiki/Okapi', 'https://en.m.wikipedia.org/wiki/Okapi'])(
    'accepts the Wikipedia host in %s',
    (value) => {
      expect(titleFromWikipediaLinkOrName(value)).toBe('Okapi');
    },
  );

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

describe('AI draft workflow helpers', () => {
  it('fills only empty values and returns alternate names as suggestions', () => {
    const application = buildAiDraftApplication(
      draftResponse({
        commonName: 'New common name',
        scientificName: 'Sula nebouxii',
        dangerLevel: 'Dangerous',
        activityPattern: 'Diurnal',
        skittishness: 'High',
        handlingOk: false,
      }),
      {
        commonName: 'Existing common name',
        scientificName: 'sula   nebouxii',
        dangerLevel: 'Harmless',
        activityPattern: '',
        skittishness: null,
        handlingOk: 'true',
      },
    );

    expect(application.profile).toBe('A profile.\n\nFun fact: A fun fact.');
    expect(application.names).toEqual({});
    expect(application.gameFacts).toEqual({ activityPattern: 'Diurnal', skittishness: 'High' });
    expect(application.nameSuggestions).toEqual([
      { field: 'commonName', value: 'New common name' },
    ]);
  });

  it('fills blank names and maps a true handling suggestion onto the Yes option', () => {
    const application = buildAiDraftApplication(
      draftResponse({
        commonName: '  Blue-footed booby  ',
        scientificName: 'Sula nebouxii',
        handlingOk: true,
      }),
      {
        commonName: '   ',
        scientificName: null,
        dangerLevel: null,
        activityPattern: null,
        skittishness: null,
        handlingOk: '',
      },
    );

    expect(application.names).toEqual({
      commonName: 'Blue-footed booby',
      scientificName: 'Sula nebouxii',
    });
    expect(application.nameSuggestions).toEqual([]);
    expect(application.gameFacts).toEqual({ handlingOk: 'true' });
  });

  it('detects existing profile or fun-fact text before replacement', () => {
    expect(hasExistingDraftProfile('Existing profile')).toBe(true);
    expect(hasExistingDraftProfile('Fun fact: Existing fact')).toBe(true);
    expect(hasExistingDraftProfile('  ')).toBe(false);
  });

  it('normalizes and filters unsafe draft source URLs', () => {
    expect(
      safeAiDraftSources([
        { title: 'Source', url: 'https://example.test/article' },
        { title: 'Plain HTTP', url: 'http://example.test/legacy' },
        { title: 'Insecure', url: 'javascript:alert(1)' },
        { title: 'Relative', url: '/relative/source' },
        { title: 'Malformed', url: 'not a URL' },
      ]),
    ).toEqual([
      { title: 'Source', url: 'https://example.test/article', host: 'example.test' },
      { title: 'Plain HTTP', url: 'http://example.test/legacy', host: 'example.test' },
    ]);
  });
});
