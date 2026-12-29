import { afterNextRender, effect, untracked } from '@angular/core';
import type { DestroyRef, Injector } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart } from '@angular/router';
import type { ActivatedRoute, Router } from '@angular/router';
import { filter } from 'rxjs';
import { isKnownIucnStatus } from '../shared/iucn';
import { AnimalListState, PAGE_SIZE } from './animal-list-state';
import {
  listQueryParamsEqual,
  parseListQueryParams,
  serializeListQueryParams,
} from './list-query-params';

export class AnimalListRouteSync {
  private writingQueryParams = false;
  private skipNextScrollCapture = false;
  private queryWriteId = 0;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly state: AnimalListState,
    private readonly clearFilters: () => void,
    private readonly injector: Injector,
    private readonly destroyRef: DestroyRef,
  ) {}

  connect(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (this.writingQueryParams) return;
      const parsed = parseListQueryParams(params);
      if (!parsed && params.keys.length > 0) return;
      const filters = parsed ?? {};
      if (listQueryParamsEqual(serializeListQueryParams(this.queryState()), params)) return;

      this.state.visibleCount.set(PAGE_SIZE);
      this.state.query.set('');
      this.clearFilters();
      this.state.sortBy.set('relevance');
      if (filters.query !== undefined) this.state.query.set(filters.query);
      if (filters.classes) this.state.selectedClasses.set(new Set(filters.classes));
      if (filters.habitats) this.state.selectedHabitats.set(new Set(filters.habitats));
      if (filters.ranges) this.state.selectedRangeAreas.set(new Set(filters.ranges));
      if (filters.statuses) {
        this.state.selectedStatuses.set(
          new Set(
            filters.statuses.filter(isKnownIucnStatus).map((status) => status.trim().toLowerCase()),
          ),
        );
      }
      if (filters.favoritesOnly) this.state.favoritesOnly.set(true);
      if (filters.sortBy) this.state.sortBy.set(filters.sortBy);
      if (filters.lengthFrom !== undefined) this.state.lengthFrom.set(filters.lengthFrom);
      if (filters.lengthTo !== undefined) this.state.lengthTo.set(filters.lengthTo);
      if (filters.weightFrom !== undefined) this.state.weightFrom.set(filters.weightFrom);
      if (filters.weightTo !== undefined) this.state.weightTo.set(filters.weightTo);
      this.state.scrollY.set(0);
    });

    effect(
      () => {
        const queryParams = serializeListQueryParams(this.queryState());
        untracked(() => {
          if (listQueryParamsEqual(queryParams, this.route.snapshot.queryParamMap)) return;
          const writeId = ++this.queryWriteId;
          this.writingQueryParams = true;
          this.skipNextScrollCapture = true;
          void this.router.navigate([], { queryParams, replaceUrl: true }).then(
            () => this.finishQueryWrite(writeId),
            () => this.finishQueryWrite(writeId),
          );
        });
      },
      { injector: this.injector },
    );

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        if (this.skipNextScrollCapture) {
          this.skipNextScrollCapture = false;
          return;
        }
        this.state.scrollY.set(window.scrollY);
      });
  }

  private queryState() {
    return {
      query: this.state.query(),
      classes: this.state.selectedClasses(),
      habitats: this.state.selectedHabitats(),
      statuses: this.state.selectedStatuses(),
      ranges: this.state.selectedRangeAreas(),
      favoritesOnly: this.state.favoritesOnly(),
      sortBy: this.state.sortBy(),
      lengthFrom: this.state.lengthFrom(),
      lengthTo: this.state.lengthTo(),
      weightFrom: this.state.weightFrom(),
      weightTo: this.state.weightTo(),
    };
  }

  private finishQueryWrite(writeId: number): void {
    if (writeId !== this.queryWriteId) return;
    this.writingQueryParams = false;
    this.skipNextScrollCapture = false;
  }
}

export function restoreAnimalListScroll(scrollY: () => number, injector: Injector): void {
  afterNextRender(() => window.scrollTo(0, scrollY()), { injector });
}
