import { convertToParamMap } from '@angular/router';
import { parseListQueryParams } from './list-query-params';

describe('parseListQueryParams', () => {
  it('parses each supported parameter', () => {
    expect(parseListQueryParams(convertToParamMap({ q: 'frog' }))).toEqual({ query: 'frog' });
    expect(parseListQueryParams(convertToParamMap({ class: 'bird' }))).toEqual({
      classes: ['bird'],
    });
    expect(parseListQueryParams(convertToParamMap({ habitat: 'desert' }))).toEqual({
      habitats: ['desert'],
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
