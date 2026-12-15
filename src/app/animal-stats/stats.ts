import { Component, inject, signal } from '@angular/core';
import { StatsService } from './stats.service';
import { AnimalStats } from '../animal-model/animal-stats.model';
import { displayLabel, DisplayLabelKind } from '../shared/display-labels';

interface StatsRow {
  key: string;
  label: string;
  count: number;
  percentage: string;
  barWidth: number;
  status: string | null;
  muted: boolean;
}

const MIN_BAR_WIDTH = 6;

@Component({
  selector: 'app-stats',
  styleUrl: './stats.css',
  templateUrl: './stats.html',
})
export class Stats {
  private statsService = inject(StatsService);
  stats = signal<AnimalStats | undefined>(undefined);
  loadFailed = signal(false);

  protected rowsFor(
    group: DisplayLabelKind,
    values: Record<string, number>,
    totalAnimals: number,
  ): StatsRow[] {
    const rows = Object.entries(values)
      .filter(([key]) => !(group === 'iucn' && key.trim().toLowerCase() === 'unknown'))
      .map(([key, count]) => {
        const normalizedKey = key.trim().toLowerCase();
        const percentage = totalAnimals > 0 ? Math.round((count / totalAnimals) * 100) : 0;

        return {
          key,
          label:
            group === 'iucn' && normalizedKey === 'not set' ? 'Not set' : displayLabel(group, key),
          count,
          percentage: totalAnimals > 0 && count > 0 && percentage === 0 ? '<1%' : `${percentage}%`,
          barWidth: 0,
          status: group === 'iucn' ? normalizedKey : null,
          muted: normalizedKey === '' || normalizedKey === 'unknown' || normalizedKey === 'not set',
        };
      })
      .sort(
        (a, b) =>
          b.count - a.count || a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }),
      );
    const largestCount = Math.max(0, ...rows.map(({ count }) => count));

    return rows.map((row) => ({
      ...row,
      barWidth:
        totalAnimals > 0 && row.count > 0 && largestCount > 0
          ? Math.max((row.count / largestCount) * 100, MIN_BAR_WIDTH)
          : 0,
    }));
  }

  constructor() {
    this.statsService.getStats().subscribe({
      next: (stats) => this.stats.set(stats),
      error: () => this.loadFailed.set(true),
    });
  }
}
