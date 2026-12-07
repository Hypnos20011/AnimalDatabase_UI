import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Animal } from '../animal-model/animal.model';
import { AnimalCard } from '../shared/animal-card/animal-card';
import { profileCardLine } from '../shared/profile';

@Component({
  selector: 'app-home-hero',
  imports: [AnimalCard],
  templateUrl: './home-hero.html',
  styleUrl: './home-hero.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeHero {
  readonly animals = input<Animal[]>([]);

  protected line(animal: Animal): string {
    return profileCardLine(animal.profile, 190);
  }

  protected featuredLabel(): string {
    return 'Featured today';
  }

  protected readMoreLabel(): string {
    return 'Read more';
  }
}
