import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  model,
  output,
  Renderer2,
  signal,
  viewChild,
} from '@angular/core';
import type { Animal } from '../../animal-model/animal.model';
import { pluralWord } from '../plural';
import { photoSource, PhotoSource } from '../photo-source';
import { photoObjectPosition } from '../photo-focus';
import { normalizeText } from '../../animals-list/animal-search';
import { shouldShowScientificName } from '../scientific-name';
import { NoPhotoPlaceholder } from '../no-photo-placeholder/no-photo-placeholder';

let nextSearchBoxId = 0;

@Component({
  selector: 'app-animal-search-box',
  imports: [NoPhotoPlaceholder],
  templateUrl: './animal-search-box.html',
  styleUrl: './animal-search-box.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnimalSearchBox {
  protected readonly shouldShowScientificName = shouldShowScientificName;
  readonly value = model('');
  readonly suggestions = input<readonly Animal[]>([]);
  readonly placeholder = input('');
  readonly inputLabel = input.required<string>();
  readonly hint = input<string | undefined>();
  readonly inputId = input<string | undefined>();
  readonly ariaKeyshortcuts = input<string | undefined>();
  readonly title = input<string | undefined>();
  readonly suggestionChosen = output<Animal>();
  readonly submitted = output<string>();

  private readonly fallbackPhotoIds = signal<Set<number>>(new Set());
  protected readonly failedPhotoIds = signal<Set<number>>(new Set());
  protected photoSourceFor(animal: Animal): PhotoSource | null {
    const media = this.fallbackPhotoIds().has(animal.id) ? null : animal.thumbnail;
    return photoSource(animal.thumbnailUrl, media);
  }

  protected thumbnailPosition(animal: Animal): string {
    return photoObjectPosition(animal.thumbnailFocusX, animal.thumbnailFocusY, '50% 50%');
  }

  protected onPhotoError(animal: Animal): void {
    if (this.photoSourceFor(animal)?.selfHosted) {
      this.fallbackPhotoIds.update((ids) => new Set(ids).add(animal.id));
      return;
    }
    this.failedPhotoIds.update((ids) => new Set(ids).add(animal.id));
  }
  protected readonly resolvedInputId = computed(() => this.inputId() || this.generatedInputId);
  protected readonly listboxId = computed(() => `${this.resolvedInputId()}-suggestions`);
  protected readonly hintId = computed(() => `${this.resolvedInputId()}-hint`);
  protected readonly dropdownOpen = computed(
    () => this.opened() && normalizeText(this.value()).length >= 2 && this.suggestions().length > 0,
  );
  protected readonly activeDescendantId = computed(() => {
    const index = this.highlightedIndex();
    const animal = this.suggestions()[index];
    return this.dropdownOpen() && animal ? this.optionId(animal, index) : null;
  });
  protected readonly liveCount = computed(() => {
    if (!this.dropdownOpen()) return '';
    const count = this.suggestions().length;
    return `${new Intl.NumberFormat('en').format(count)}${pluralWord(count, {
      one: ' suggestion available',
      other: ' suggestions available',
    })}`;
  });
  private readonly generatedInputId = `animal-search-${++nextSearchBoxId}`;
  private readonly opened = signal(false);
  private readonly highlightedIndex = signal(-1);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);
  private readonly renderer = inject(Renderer2);
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  constructor() {
    effect(() => {
      this.suggestions();
      this.highlightedIndex.set(-1);
    });

    effect((onCleanup) => {
      if (!this.dropdownOpen()) return;
      const removeListener = this.renderer.listen(
        'document',
        'pointerdown',
        (event: PointerEvent) => {
          const target = event.target;
          if (target instanceof Node && !this.host.nativeElement.contains(target)) this.close();
        },
      );
      onCleanup(removeListener);
    });
  }

  focus(): void {
    this.searchInput()?.nativeElement.focus();
  }

  select(): void {
    this.searchInput()?.nativeElement.select();
  }

  protected optionId(animal: Animal, index: number): string {
    return `${this.listboxId()}-option-${index}-${animal.id}`;
  }

  protected onFocus(): void {
    this.opened.set(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    const nextTarget = event.relatedTarget;
    const inside = nextTarget instanceof Node && this.host.nativeElement.contains(nextTarget);
    if (!inside) this.close();
  }

  protected onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.value.set(value);
    this.highlightedIndex.set(-1);
    if (normalizeText(value).length < 2) this.close();
    else this.opened.set(true);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const count = this.suggestions().length;
      if (count === 0 || normalizeText(this.value()).length < 2) return;
      event.preventDefault();
      this.opened.set(true);
      const current = this.highlightedIndex();
      let next = current;
      if (event.key === 'ArrowDown') {
        next = current < 0 ? 0 : (current + 1) % count;
      } else {
        next = current < 0 ? count - 1 : (current - 1 + count) % count;
      }
      this.highlightedIndex.set(next);
      this.scrollOptionIntoView(next);
      return;
    }

    if (event.key === 'Escape') {
      if (!this.dropdownOpen()) return;
      event.preventDefault();
      event.stopPropagation();
      this.close();
      return;
    }

    if (event.key === 'Enter') {
      const index = this.highlightedIndex();
      const animal = this.dropdownOpen() ? this.suggestions()[index] : undefined;
      if (animal) {
        event.preventDefault();
        event.stopPropagation();
        this.choose(animal);
      } else {
        this.submitted.emit(this.value());
        this.close();
      }
    }
  }

  protected onOptionPointerDown(event: PointerEvent): void {
    event.preventDefault();
  }

  protected highlight(index: number): void {
    this.highlightedIndex.set(index);
  }

  protected choose(animal: Animal): void {
    this.suggestionChosen.emit(animal);
    this.close();
  }

  private close(): void {
    this.opened.set(false);
    this.highlightedIndex.set(-1);
  }

  private scrollOptionIntoView(index: number): void {
    const animal = this.suggestions()[index];
    if (!animal) return;
    const id = this.optionId(animal, index);
    afterNextRender(
      () => {
        const option = this.host.nativeElement.querySelector(`#${id}`) as HTMLElement | null;
        option?.scrollIntoView?.({ block: 'nearest' });
      },
      { injector: this.injector },
    );
  }
}
