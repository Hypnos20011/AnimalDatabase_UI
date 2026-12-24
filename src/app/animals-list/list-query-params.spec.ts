import { convertToParamMap } from '@angular/router';
import { HABITAT_TYPES } from '../shared/habitat-types';
import { RANGE_AREA_IDS } from '../shared/range-areas';
import {
  listQueryParamsEqual,
  parseListQueryParams,
  serializeListQueryParams,
} from './list-query-params';

describe('parseListQueryParams', () => {
  it('parses each supported parameter', () => {
    expect(parseListQueryParams(convertToParamMap({ q: 'frog' }))).toEqual({ query: 'frog' });
    expect(parseListQueryParams(convertToParamMap({ class: 'bird' }))).toEqual({
      classes: ['bird'],
    });
    expect(parseListQueryParams(convertToParamMap({ habitat: 'desert' }))).toEqual({
      habitats: ['desert'],
    });
    expect(parseListQueryParams(convertToParamMap({ range: 'africa,north america' }))).toEqual({
      ranges: ['africa', 'north america'],
    });
    expect(parseListQueryParams(convertToParamMap({ range: 'OCEANIA' }))).toEqual({
      ranges: ['oceania'],
    });
    expect(
      parseListQueryParams(
        convertToParamMap({ lengthFrom: '10', lengthTo: '40', weightFrom: '1', weightTo: '2.5' }),
      ),
    ).toEqual({
      lengthFrom: 10,
      lengthTo: 40,
      weightFrom: 1,
      weightTo: 2.5,
    });
    expect(
      parseListQueryParams(convertToParamMap({ status: 'critically endangered,endangered' })),
    ).toEqual({ statuses: ['critically endangered', 'endangered'] });
    expect(parseListQueryParams(convertToParamMap({ favorites: '1' }))).toEqual({
      favoritesOnly: true,
    });
    expect(parseListQueryParams(convertToParamMap({ sort: 'length-asc' }))).toEqual({
      sortBy: 'length-asc',
    });
    expect(parseListQueryParams(convertToParamMap({ lengthFrom: '0', weightTo: '0' }))).toEqual({
      lengthFrom: 0,
      weightTo: 0,
    });
    expect(
      parseListQueryParams(convertToParamMap({ lengthFrom: ' 10 ', weightTo: ' 2.5 ' })),
    ).toEqual({
      lengthFrom: 10,
      weightTo: 2.5,
    });
  });

  it('parses comma lists in canonical case without duplicates', () => {
    expect(
      parseListQueryParams(
        convertToParamMap({ class: ' BIRD,unknown,bird ', habitat: 'DESERT, ocean,unknown' }),
      ),
    ).toEqual({ classes: ['bird'], habitats: ['desert', 'ocean'] });
  });

  it('keeps multi-word habitat values in a comma list', () => {
    expect(
      parseListQueryParams(
        convertToParamMap({ habitat: 'forest, Tropical Rainforest,deep sea,unknown,coral reef' }),
      ),
    ).toEqual({ habitats: ['forest', 'tropical rainforest', 'deep sea', 'coral reef'] });
  });

  it('ignores unknown or invalid values', () => {
    expect(
      parseListQueryParams(
        convertToParamMap({
          q: ' ',
          class: 'unknown',
          habitat: 'unknown',
          range: 'unknown',
          lengthFrom: 'nope',
          lengthTo: 'Infinity',
          weightFrom: 'NaN',
          status: 'unknown',
          favorites: 'true',
          sort: 'made-up',
        }),
      ),
    ).toBeNull();
  });

  it('keeps recognized range values and drops unknown ones from the same list', () => {
    expect(
      parseListQueryParams(convertToParamMap({ range: ' Africa,unknown,africa,indian ocean ' })),
    ).toEqual({ ranges: ['africa', 'indian ocean'] });
  });

  it('returns null when there are no query parameters', () => {
    expect(parseListQueryParams(convertToParamMap({}))).toBeNull();
  });

  it('keeps every known habitat and range area through a shared list link', () => {
    const habitats = [...HABITAT_TYPES];
    const ranges = [...RANGE_AREA_IDS];

    expect(
      parseListQueryParams(
        convertToParamMap(
          serializeListQueryParams({
            query: '',
            classes: [],
            habitats,
            statuses: [],
            ranges,
            favoritesOnly: false,
            sortBy: 'relevance',
            lengthFrom: null,
            lengthTo: null,
            weightFrom: null,
            weightTo: null,
          }),
        ),
      ),
    ).toEqual({
      habitats: [...habitats].sort(),
      ranges: [...ranges].sort(),
    });
  });
});

describe('serializeListQueryParams', () => {
  it('writes the active list state and omits defaults', () => {
    expect(
      serializeListQueryParams({
        query: ' frog ',
        classes: ['bird'],
        habitats: ['desert'],
        statuses: ['endangered'],
        ranges: ['north america', 'africa'],
        favoritesOnly: true,
        sortBy: 'length-asc',
        lengthFrom: 10,
        lengthTo: 40,
        weightFrom: 1,
        weightTo: 2,
      }),
    ).toEqual({
      q: 'frog',
      class: 'bird',
      habitat: 'desert',
      status: 'endangered',
      range: 'africa,north america',
      favorites: '1',
      sort: 'length-asc',
      lengthFrom: '10',
      lengthTo: '40',
      weightFrom: '1',
      weightTo: '2',
    });
    expect(
      serializeListQueryParams({
        query: '',
        classes: [],
        habitats: [],
        statuses: [],
        ranges: [],
        favoritesOnly: false,
        sortBy: 'relevance',
        lengthFrom: null,
        lengthTo: null,
        weightFrom: null,
        weightTo: null,
      }),
    ).toEqual({});
    expect(
      serializeListQueryParams({
        query: '',
        classes: [],
        habitats: [],
        statuses: [],
        ranges: [],
        favoritesOnly: false,
        sortBy: 'relevance',
        lengthFrom: 0,
        lengthTo: 0,
        weightFrom: 0,
        weightTo: 0,
      }),
    ).toEqual({
      lengthFrom: '0',
      lengthTo: '0',
      weightFrom: '0',
      weightTo: '0',
    });
    expect(
      serializeListQueryParams({
        query: '',
        classes: [],
        habitats: ['deep sea', 'coral reef', 'tropical rainforest'],
        statuses: [],
        ranges: [],
        favoritesOnly: false,
        sortBy: 'relevance',
        lengthFrom: null,
        lengthTo: null,
        weightFrom: null,
        weightTo: null,
      }),
    ).toEqual({ habitat: 'coral reef,deep sea,tropical rainforest' });
  });

  it('compares serialized params with the current URL', () => {
    expect(listQueryParamsEqual({ class: 'bird' }, convertToParamMap({ class: 'bird' }))).toBe(
      true,
    );
    expect(listQueryParamsEqual({ class: 'bird' }, convertToParamMap({}))).toBe(false);
    expect(listQueryParamsEqual({ class: ['bird', 'mammal'] }, { class: 'bird,mammal' })).toBe(
      true,
    );
    expect(listQueryParamsEqual({ q: '' }, convertToParamMap({}))).toBe(true);
    expect(
      listQueryParamsEqual(
        { status: ['endangered', 'vulnerable'] },
        convertToParamMap({ status: 'endangered,vulnerable' }),
      ),
    ).toBe(true);
    expect(
      listQueryParamsEqual(
        { lengthFrom: '10' },
        convertToParamMap({ lengthFrom: '10', lengthTo: '' }),
      ),
    ).toBe(true);
    expect(listQueryParamsEqual({ class: 'bird', utm_campaign: 'share' }, { class: 'bird' })).toBe(
      false,
    );
  });
});
