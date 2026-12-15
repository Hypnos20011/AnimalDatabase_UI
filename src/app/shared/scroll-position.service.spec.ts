import { TestBed } from '@angular/core/testing';
import { ScrollPositionService } from './scroll-position.service';

describe('ScrollPositionService', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [ScrollPositionService] }));

  it('stores and restores positions independently by key', () => {
    const positions = TestBed.inject(ScrollPositionService);

    positions.save('collection:at-risk', 640);
    positions.save('collection:tiny', 180);

    expect(positions.restore('collection:at-risk')).toBe(640);
    expect(positions.restore('collection:tiny')).toBe(180);
    expect(positions.restore('collection:longest')).toBeNull();
  });

  it('clears only the requested position', () => {
    const positions = TestBed.inject(ScrollPositionService);
    positions.save('collection:at-risk', 640);
    positions.save('collection:tiny', 180);

    positions.clear('collection:tiny');

    expect(positions.restore('collection:at-risk')).toBe(640);
    expect(positions.restore('collection:tiny')).toBeNull();
  });
});
