import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ScrollPositionService {
  private readonly positions = new Map<string, number>();

  save(key: string, position: number = window.scrollY): void {
    this.positions.set(key, position);
  }

  restore(key: string): number | null {
    return this.positions.get(key) ?? null;
  }

  clear(key: string): void {
    this.positions.delete(key);
  }
}
