import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { EMPTY, Subscription, catchError, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import { Animal } from '../animal-model/animal.model';
import { AnimalImage } from '../animal-model/animal-image.model';
import { AnimalService } from '../shared/animal.service';
import { resetPageMeta } from '../shared/page-meta';
import { AnimalEvolution } from './animal-evolution.model';
import { AnimalEvolutionService } from './animal-evolution.service';
import { EvolutionTimeline } from './evolution-timeline';

@Component({
  selector: 'app-animal-evolution',
  imports: [RouterLink, EvolutionTimeline],
  templateUrl: './animal-evolution.html',
  styleUrl: './animal-evolution.css',
})
export class AnimalEvolutionPage {
  id = input.required<string>();
  animal = signal<Animal | null>(null);
  history = signal<AnimalEvolution | null>(null);
  images = signal<AnimalImage[]>([]);
  loading = signal(true);
  notFound = signal(false);
  loadError = signal(false);
  private animalService = inject(AnimalService);
  private evolutionService = inject(AnimalEvolutionService);
  private title = inject(Title);
  private meta = inject(Meta);
  private request?: Subscription;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => {
      this.request?.unsubscribe();
      resetPageMeta(this.title, this.meta);
    });
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  retry(): void {
    this.load(this.id());
  }

  private load(id: string): void {
    this.request?.unsubscribe();
    this.animal.set(null);
    this.history.set(null);
    this.images.set([]);
    this.loading.set(true);
    this.notFound.set(false);
    this.loadError.set(false);
    this.title.setTitle('Evolution · Unusual Animals');

    const animalId = Number(id);
    if (!Number.isInteger(animalId) || animalId <= 0) {
      this.loading.set(false);
      this.notFound.set(true);
      return;
    }

    this.request = this.animalService
      .getById(animalId)
      .pipe(
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.loading.set(false);
            this.notFound.set(true);
            return EMPTY;
          }
          return throwError(() => error);
        }),
        switchMap((animal) => {
          this.title.setTitle(`${animal.commonName} evolution · Unusual Animals`);
          return forkJoin({
            history: this.evolutionService.getByScientificName(animal.scientificName ?? ''),
            images: this.animalService.getImages(animalId).pipe(catchError(() => of([]))),
          }).pipe(map((result) => ({ animal, ...result })));
        }),
      )
      .subscribe({
        next: ({ animal, history, images }) => {
          this.animal.set(animal);
          this.history.set(history);
          this.images.set(images);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.notFound.set(false);
          this.loadError.set(true);
        },
      });
  }
}
