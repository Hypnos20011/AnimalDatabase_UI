import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { displayLabel } from '../shared/display-labels';
import { rangeAreaLabel } from '../shared/range-areas';
import { HomeCount } from './home-data';

@Component({
  selector: 'app-home-chip-section',
  imports: [RouterLink],
  templateUrl: './chip-section.html',
  styleUrl: './chip-section.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeChipSection {
  readonly sectionId = input.required<'kinds' | 'habitats' | 'regions'>();
  readonly title = input.required<string>();
  readonly group = input.required<'class' | 'habitat' | 'range'>();
  readonly counts = input<HomeCount[]>([]);
  readonly showHeading = input(true);

  protected chipLabel(value: string): string {
    const group = this.group();
    return group === 'range' ? rangeAreaLabel(value) : displayLabel(group, value);
  }

  protected chipQuery(value: string): Record<string, string> {
    if (this.group() === 'class') return { class: value };
    if (this.group() === 'habitat') return { habitat: value };
    return { range: value };
  }
}
