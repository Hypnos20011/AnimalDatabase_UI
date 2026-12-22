import { convertToParamMap } from '@angular/router';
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
    expect(parseListQueryParams(convertToParamMap({ lengthFrom: '10', weightTo: '2.5' }))).toEqual({
      lengthFrom: 10,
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
  });

  it('parses comma lists in canonical case without duplicates', () => {
    expect(
      parseListQueryParams(
        convertToParamMap({ class: ' BIRD,unknown,bird ', habitat: 'DESERT, ocean,unknown' }),
      ),
    ).toEqual({ classes: ['bird'], habitats: ['desert', 'ocean'] });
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
          status: 'unknown',
          favorites: 'true',
          sort: 'made-up',
        }),
      ),
    ).toBeNull();
  });

  it('returns null when there are no query parameters', () => {
    expect(parseListQueryParams(convertToParamMap({}))).toBeNull();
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
        ranges: ['africa'],
        favoritesOnly: true,
        sortBy: 'length-asc',
        lengthFrom: 10,
        lengthTo: null,
        weightFrom: null,
        weightTo: 2,
      }),
    ).toEqual({
      q: 'frog',
      class: 'bird',
      habitat: 'desert',
      status: 'endangered',
      range: 'africa',
      favorites: '1',
      sort: 'length-asc',
      lengthFrom: '10',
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
  });

  it('compares serialized params with the current URL', () => {
    expect(listQueryParamsEqual({ class: 'bird' }, convertToParamMap({ class: 'bird' }))).toBe(
      true,
    );
    expect(listQueryParamsEqual({ class: 'bird' }, convertToParamMap({}))).toBe(false);
  });
});
