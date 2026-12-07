import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Animal } from '../animal-model/animal.model';
import { CompareService } from '../compare/compare.service';
import { LanguageService } from '../shared/i18n/language.service';

@Component({
  selector: 'app-list-compare-tray',
  imports: [RouterLink],
  templateUrl: './list-compare-tray.html',
  styleUrl: './list-compare-tray.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListCompareTray {
  protected readonly i18n = inject(LanguageService);
  protected readonly compare = inject(CompareService);
  readonly items = input.required<Animal[]>();
  protected readonly canCompare = computed(
    () => this.compare.ready() && this.items().length === this.compare.count(),
  );

  protected removeLabel(animal: Animal): string {
    return this.i18n.t('compare.remove', { name: animal.commonName });
  }
}
