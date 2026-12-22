import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  viewChild,
} from '@angular/core';
import { AnimalListState } from './animal-list-state';
import { displayLabel } from '../shared/display-labels';
import { formatCount } from '../shared/plural';
import { rangeAreaLabel } from '../shared/range-areas';

@Component({
  selector: 'app-list-filters-dialog',
  templateUrl: './list-filters-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListFiltersDialog {
  readonly classes = input.required<string[]>();
  readonly statuses = input.required<string[]>();
  readonly habitats = input.required<string[]>();
  readonly rangeAreas = input.required<string[]>();
  readonly statusCounts = input.required<ReadonlyMap<string, number>>();
  readonly habitatCounts = input.required<ReadonlyMap<string, number>>();
  readonly rangeAreaCounts = input.required<ReadonlyMap<string, number>>();
  readonly resultCount = input.required<number>();
  readonly close = output<void>();
  readonly clearAll = output<void>();
  protected readonly state = inject(AnimalListState);
  protected readonly displayLabel = displayLabel;
  protected readonly rangeAreaLabel = rangeAreaLabel;
  protected readonly showAnimalsLabel = computed(
    () => `Show ${formatCount(this.resultCount(), { one: 'animal', other: 'animals' })}`,
  );
  private readonly injector = inject(Injector);
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  constructor() {
    afterNextRender(() => this.closeButton()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected onDialogKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const dialog = event.currentTarget as HTMLElement;
    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  protected isClassActive(value: string): boolean {
    return this.state.selectedClasses().has(value);
  }

  protected toggleClass(value: string): void {
    this.state.selectedClasses.update((selected) => toggle(selected, value));
  }

  protected isStatusActive(value: string): boolean {
    return this.state.selectedStatuses().has(value);
  }

  protected toggleStatus(value: string): void {
    this.state.selectedStatuses.update((selected) => toggle(selected, value));
  }

  protected isHabitatActive(value: string): boolean {
    return this.state.selectedHabitats().has(value);
  }

  protected toggleHabitat(value: string): void {
    this.state.selectedHabitats.update((selected) => toggle(selected, value));
  }

  protected isRangeAreaActive(value: string): boolean {
    return this.state.selectedRangeAreas().has(value);
  }

  protected toggleRangeArea(value: string): void {
    this.state.selectedRangeAreas.update((selected) => toggle(selected, value));
  }

  protected toNumber(value: string): number | null {
    const parsed = parseFloat(value);
    return Number.isNaN(parsed) ? null : parsed;
  }

  protected statusCount(value: string): number {
    return this.statusCounts().get(value) ?? 0;
  }

  protected habitatCount(value: string): number {
    return this.habitatCounts().get(value) ?? 0;
  }

  protected rangeAreaCount(value: string): number {
    return this.rangeAreaCounts().get(value) ?? 0;
  }
}

function toggle(values: Set<string>, value: string): Set<string> {
  const next = new Set(values);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}
