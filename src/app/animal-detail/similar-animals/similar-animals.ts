import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  Injector,
  OnDestroy,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, defer, of, Subject, switchMap } from 'rxjs';
import { Animal } from '../../animal-model/animal.model';
import { AnimalCard } from '../../shared/animal-card/animal-card';
import { AnimalCatalogService } from '../../shared/animal-catalog.service';
import { profileCardLine } from '../../shared/profile';
import { similarAnimals } from '../../shared/similar-animals';
import { scrollCardRow } from '../../shared/card-row-scroll';
import { HorizontalWheelScroll } from '../../shared/horizontal-wheel-scroll.directive';

@Component({
  selector: 'app-similar-animals',
  imports: [AnimalCard, HorizontalWheelScroll],
  templateUrl: './similar-animals.html',
  styleUrl: './similar-animals.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimilarAnimals implements OnDestroy {
  readonly animal = input.required<Animal>();
  private readonly catalog = inject(AnimalCatalogService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly profileCardLine = profileCardLine;
  protected readonly animals = signal<Animal[]>([]);
  protected readonly hasOverflow = signal(false);
  protected readonly canScrollPrevious = signal(false);
  protected readonly canScrollNext = signal(false);
  private readonly requests = new Subject<Animal>();
  private readonly injector = inject(Injector);
  private readonly row = viewChild<ElementRef<HTMLElement>>('row');
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    this.requests
      .pipe(
        switchMap((animal) =>
          defer(() => this.catalog.publicAnimals()).pipe(
            catchError(() => of([])),
            switchMap((catalog) => of(similarAnimals(animal, catalog))),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((animals) => this.animals.set(animals));

    effect(() => {
      const animal = this.animal();
      this.animals.set([]);
      this.requests.next(animal);
    });

    effect(() => {
      this.animals();
      afterNextRender(() => this.observeRow(), { injector: this.injector });
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  protected updateScrollState(): void {
    const row = this.row()?.nativeElement;
    if (!row) return;
    const lastPosition = Math.max(0, row.scrollWidth - row.clientWidth);
    this.hasOverflow.set(lastPosition > 1);
    this.canScrollPrevious.set(row.scrollLeft > 1);
    this.canScrollNext.set(row.scrollLeft < lastPosition - 1);
  }

  protected onRowKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const row = this.row()?.nativeElement;
    if (!row || row.scrollWidth <= row.clientWidth) return;
    event.preventDefault();
    scrollCardRow(row, event.key === 'ArrowRight' ? 1 : -1);
  }

  protected scroll(direction: -1 | 1): void {
    const row = this.row()?.nativeElement;
    if (row) scrollCardRow(row, direction);
  }

  private observeRow(): void {
    const row = this.row()?.nativeElement;
    if (!row) return;
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver ??= new ResizeObserver(() => this.updateScrollState());
      this.resizeObserver.disconnect();
      this.resizeObserver.observe(row);
      for (const card of Array.from(row.children)) this.resizeObserver.observe(card);
    }
    this.updateScrollState();
  }
}
