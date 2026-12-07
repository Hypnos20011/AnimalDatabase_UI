import { Component, inject, signal } from '@angular/core';
import { StatsService } from './stats.service';
import { AnimalStats } from '../animal-model/animal-stats.model';
import { KeyValuePipe } from '@angular/common';
import { displayLabel } from '../shared/display-labels';

@Component({
  imports: [KeyValuePipe],
  selector: 'app-stats',
  styleUrl: './stats.css',
  templateUrl: './stats.html',
})
export class Stats {
  private statsService = inject(StatsService);
  protected readonly displayLabel = displayLabel;
  stats = signal<AnimalStats | undefined>(undefined);
  loadFailed = signal(false);

  constructor() {
    this.statsService.getStats().subscribe({
      next: (stats) => this.stats.set(stats),
      error: () => this.loadFailed.set(true),
    });
  }
}
