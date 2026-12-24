import {
  RECENTLY_VIEWED_LIMIT,
  RECENTLY_VIEWED_STORAGE,
  RecentlyViewedService,
} from './recently-viewed.service';
import { TestBed } from '@angular/core/testing';

describe('RecentlyViewedService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => localStorage.clear());

  function service(): RecentlyViewedService {
    return TestBed.inject(RecentlyViewedService);
  }

  it('starts empty when nothing is stored', () => {
    expect(service().recent()).toEqual([]);
  });

  it('records a viewed animal at the front and persists it', () => {
    const viewed = service();
    viewed.record(2, 'Okapi');

    expect(viewed.recent()).toEqual([{ id: 2, commonName: 'Okapi' }]);
    expect(JSON.parse(localStorage.getItem(RECENTLY_VIEWED_STORAGE)!)).toEqual([
      { id: 2, commonName: 'Okapi' },
    ]);
  });

  it('moves a duplicate id to the front and updates the name', () => {
    const viewed = service();
    viewed.record(1, 'Axolotl');
    viewed.record(2, 'Okapi');
    viewed.record(1, 'Axolotl DE');

    expect(viewed.recent()).toEqual([
      { id: 1, commonName: 'Axolotl DE' },
      { id: 2, commonName: 'Okapi' },
    ]);
  });

  it('caps the list at 8 and drops the oldest', () => {
    const viewed = service();
    for (let id = 1; id <= RECENTLY_VIEWED_LIMIT + 2; id++) {
      viewed.record(id, `Animal ${id}`);
    }

    expect(viewed.recent()).toHaveLength(RECENTLY_VIEWED_LIMIT);
    expect(viewed.recent()[0]).toEqual({
      id: RECENTLY_VIEWED_LIMIT + 2,
      commonName: `Animal ${RECENTLY_VIEWED_LIMIT + 2}`,
    });
    expect(viewed.recent().at(-1)).toEqual({ id: 3, commonName: 'Animal 3' });
    expect(viewed.recent().some((item) => item.id === 1 || item.id === 2)).toBe(false);
  });

  it('restores items from localStorage', () => {
    localStorage.setItem(
      RECENTLY_VIEWED_STORAGE,
      JSON.stringify([{ id: 9, commonName: 'Quokka' }]),
    );

    expect(service().recent()).toEqual([{ id: 9, commonName: 'Quokka' }]);
  });

  it('ignores invalid stored JSON', () => {
    localStorage.setItem(RECENTLY_VIEWED_STORAGE, '{not-json');
    expect(service().recent()).toEqual([]);
  });

  it('ignores stored JSON that is not an array', () => {
    localStorage.setItem(RECENTLY_VIEWED_STORAGE, JSON.stringify({ id: 1, commonName: 'Okapi' }));
    expect(service().recent()).toEqual([]);
  });

  it('starts empty when stored recently viewed data cannot be read', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(service().recent()).toEqual([]);
    getItem.mockRestore();
  });

  it('drops invalid stored entries and keeps at most eight restored animals', () => {
    localStorage.setItem(
      RECENTLY_VIEWED_STORAGE,
      JSON.stringify([
        null,
        { id: '2', commonName: 'Skip string id' },
        { id: 3 },
        ...Array.from({ length: 10 }, (_, index) => ({
          id: index + 10,
          commonName: `Animal ${index + 10}`,
        })),
      ]),
    );

    expect(service().recent()).toEqual(
      Array.from({ length: RECENTLY_VIEWED_LIMIT }, (_, index) => ({
        id: index + 10,
        commonName: `Animal ${index + 10}`,
      })),
    );
  });

  it('keeps the in-memory recent list when persistence fails', () => {
    const viewed = service();
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });

    expect(() => viewed.record(2, 'Okapi')).not.toThrow();
    expect(viewed.recent()).toEqual([{ id: 2, commonName: 'Okapi' }]);
    setItem.mockRestore();
  });
});
