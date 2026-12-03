import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Animal } from '../animal-model/animal.model';
import { LanguageService } from '../shared/i18n/language.service';
import { AnimalCard } from '../shared/animal-card/animal-card';
import { profileSnippet, splitProfile } from '../shared/profile';

@Component({
  selector: 'app-home-hero',
  imports: [AnimalCard],
  templateUrl: './home-hero.html',
  styleUrl: './home-hero.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeHero {
  readonly animals = input<Animal[]>([]);
  readonly i18n = input.required<LanguageService>();

  protected line(animal: Animal): string {
    const parts = splitProfile(animal.profile);
    const value = parts.funFact || firstSentence(parts.text);
    return profileSnippet(value, 190);
  }

  protected featuredLabel(): string {
    return this.i18n().t('home.featured');
  }

  protected readMoreLabel(): string {
    return this.i18n().t('home.readMore');
  }
}

function firstSentence(value: string): string {
  return value.split(/(?<=[.!?])\s+/u, 1)[0] ?? '';
}
