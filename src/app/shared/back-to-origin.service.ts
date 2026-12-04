import { inject, Injectable, signal } from '@angular/core';
import { NavigationEnd, PRIMARY_OUTLET, Router, UrlTree } from '@angular/router';
import { filter } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class BackToOriginService {
  private readonly router = inject(Router);
  readonly origin = signal<string | null>(null);

  constructor() {
    this.seedFromNavigationHistory();
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.record(event.urlAfterRedirects));
  }

  pathSegments(url: string): string[] {
    return this.primarySegments(this.router.parseUrl(url));
  }

  private seedFromNavigationHistory(): void {
    let navigation = this.router.lastSuccessfulNavigation();
    while (navigation) {
      const url = this.router.serializeUrl(navigation.finalUrl ?? navigation.initialUrl);
      if (this.record(url)) return;
      navigation = navigation.previousNavigation;
    }
  }

  private record(url: string): boolean {
    const tree = this.router.parseUrl(url);
    const segments = this.primarySegments(tree);
    if (isAnimalDetail(segments) || isAnimalForm(segments)) return false;
    this.origin.set(isAnimalsList(segments) ? '/animals' : this.router.serializeUrl(tree));
    return true;
  }

  private primarySegments(tree: UrlTree): string[] {
    return tree.root.children[PRIMARY_OUTLET]?.segments.map((segment) => segment.path) ?? [];
  }
}

function isAnimalsList(segments: string[]): boolean {
  return segments.length === 1 && segments[0] === 'animals';
}

function isAnimalDetail(segments: string[]): boolean {
  return segments.length === 2 && segments[0] === 'animals' && /^\d+$/.test(segments[1]);
}

function isAnimalForm(segments: string[]): boolean {
  return (
    (segments.length === 2 && segments[0] === 'animals' && segments[1] === 'new') ||
    (segments.length === 3 &&
      segments[0] === 'animals' &&
      /^\d+$/.test(segments[1]) &&
      segments[2] === 'edit')
  );
}
