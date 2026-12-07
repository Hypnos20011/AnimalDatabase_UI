import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Animal } from '../../animal-model/animal.model';

@Component({
  selector: 'app-animal-row',
  imports: [RouterLink],
  templateUrl: './animal-row.html',
  styleUrl: './animal-row.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnimalRow {
  readonly animal = input.required<Animal>();
  readonly rank = input<number | null>(null);
  readonly stat = input('');
  readonly statStatus = input<string | null>(null);
  readonly subtitle = input<string | null>(null);
  readonly imageFailed = signal(false);
}
