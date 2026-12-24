import { TestBed } from '@angular/core/testing';
import { DefaultUrlSerializer, Navigation, NavigationEnd, Router, UrlTree } from '@angular/router';
import { Subject } from 'rxjs';
import { BackToOriginService } from './back-to-origin.service';

const serializer = new DefaultUrlSerializer();

function navigation(url: string, previousNavigation: Navigation | null = null): Navigation {
  const tree = serializer.parse(url);
  return {
    initialUrl: tree,
    finalUrl: tree,
    previousNavigation,
  } as Navigation;
}

function setup(lastSuccessfulNavigation: Navigation | null = null) {
  const events = new Subject<NavigationEnd>();
  const router = {
    events,
    parseUrl: (url: string) => serializer.parse(url),
    serializeUrl: (tree: UrlTree) => serializer.serialize(tree),
    lastSuccessfulNavigation: () => lastSuccessfulNavigation,
  };
  TestBed.configureTestingModule({
    providers: [{ provide: Router, useValue: router }],
  });
  const service = TestBed.inject(BackToOriginService);
  let id = 0;
  const navigate = (url: string) => events.next(new NavigationEnd(++id, url, url));
  return { service, navigate };
}

describe('BackToOriginService', () => {
  it('records non-detail routes and preserves home fragments and compare query params', () => {
    const { service, navigate } = setup();

    navigate('/#regions');
    expect(service.origin()).toBe('/#regions');

    navigate('/kinds');
    expect(service.origin()).toBe('/kinds');

    navigate('/habitats');
    expect(service.origin()).toBe('/habitats');

    navigate('/animals?class=bird&sort=length');
    expect(service.origin()).toBe('/animals?class=bird&sort=length');

    navigate('/collections/tiny');
    expect(service.origin()).toBe('/collections/tiny');

    navigate('/quiz');
    expect(service.origin()).toBe('/quiz');

    navigate('/compare?ids=1,2');
    expect(service.origin()).toBe('/compare?ids=1,2');
  });

  it('ignores animal details and forms without replacing the last origin', () => {
    const { service, navigate } = setup();
    navigate('/collections/tiny');

    navigate('/animals/73?from=similar#photos');
    navigate('/animals/85');
    navigate('/animals/new');
    navigate('/animals/73/edit');
    navigate('/animals/86');

    expect(service.origin()).toBe('/collections/tiny');
  });

  it('keeps the previous origin across a chain of detail navigations', () => {
    const { service, navigate } = setup();
    navigate('/animals?favorites=1');
    navigate('/animals/73');
    navigate('/animals/85');

    expect(service.origin()).toBe('/animals?favorites=1');
  });

  it('seeds the origin from the most recent eligible navigation in the history chain', () => {
    const history = navigation(
      '/animals/85',
      navigation('/animals/73', navigation('/collections/longest')),
    );
    const { service } = setup(history);

    expect(service.origin()).toBe('/collections/longest');
  });

  it('starts without an origin when navigation history contains only detail pages and forms', () => {
    const history = navigation('/animals/73/edit', navigation('/animals/73'));
    const { service } = setup(history);

    expect(service.origin()).toBeNull();
  });
});
