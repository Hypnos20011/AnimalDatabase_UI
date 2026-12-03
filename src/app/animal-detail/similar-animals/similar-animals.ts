import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, defer, of, Subject, switchMap } from 'rxjs';
import { Animal } from '../../animal-model/animal.model';
import { AnimalCard } from '../../shared/animal-card/animal-card';
import { AnimalCatalogService } from '../../shared/animal-catalog.service';
import { LanguageService } from '../../shared/i18n/language.service';
import { Language } from '../../shared/i18n/languages';
import { profileCardLine } from '../../shared/profile';
import { similarAnimals } from '../../shared/similar-animals';

@Component({
  selector: 'app-similar-animals',
  imports: [AnimalCard],
  templateUrl: './similar-animals.html',
  styleUrl: './similar-animals.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimilarAnimals {
  readonly animal = input.required<Animal>();
  readonly language = input.required<Language>();
  private readonly catalog = inject(AnimalCatalogService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly i18n = inject(LanguageService);
  protected readonly profileCardLine = profileCardLine;
  protected readonly animals = signal<Animal[]>([]);
  private readonly requests = new Subject<{ animal: Animal; language: Language }>();

  constructor() {
    this.requests
      .pipe(
        switchMap(({ animal, language }) =>
          defer(() => this.catalog.publicAnimals(language)).pipe(
            catchError(() => of([])),
            switchMap((catalog) => of(similarAnimals(animal, catalog, language))),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((animals) => this.animals.set(animals));

    effect(() => {
      const animal = this.animal();
      const language = this.language();
      this.animals.set([]);
      this.requests.next({ animal, language });
    });
  }
}
