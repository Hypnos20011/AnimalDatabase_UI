import { ChangeDetectionStrategy, Component, input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../shared/i18n/language.service';
import { HomeCount } from './home-data';

@Component({
  selector: 'app-home-chip-section',
  imports: [RouterLink],
  templateUrl: './chip-section.html',
  styleUrl: './chip-section.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeChipSection {
  readonly sectionId = input.required<'kinds' | 'habitats'>();
  readonly title = input.required<string>();
  readonly group = input.required<'class' | 'habitat'>();
  readonly counts = input<HomeCount[]>([]);
  protected readonly i18n = inject(LanguageService);
}
