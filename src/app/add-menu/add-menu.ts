import {
  afterEveryRender,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  Renderer2,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ExtinctAccessService } from '../admin/extinct-access.service';
import { SectionAccessCookieService } from '../admin/section-access-cookie.service';

@Component({
  selector: 'app-add-menu',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './add-menu.html',
  styleUrl: './add-menu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddMenu {
  readonly menuId = input.required<string>();
  readonly chosen = output<void>();
  protected readonly extinctAccess = inject(ExtinctAccessService);
  private readonly sectionCookies = inject(SectionAccessCookieService);

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);
  private readonly toggleButton = viewChild<ElementRef<HTMLButtonElement>>('toggleButton');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  protected readonly open = signal(false);
  private pendingFocus: number | null = null;

  constructor() {
    effect((onCleanup) => {
      if (!this.open()) return;
      const removeListener = this.renderer.listen('document', 'click', (event: MouseEvent) => {
        const target = event.target;
        if (target instanceof Node && !this.host.nativeElement.contains(target)) this.closeMenu();
      });
      onCleanup(removeListener);
    });

    afterEveryRender(() => {
      if (this.pendingFocus === null) return;
      const panel = this.panel()?.nativeElement;
      if (!panel) return;
      const items = panel.querySelectorAll<HTMLElement>('[role="menuitem"]');
      const index = this.pendingFocus < 0 ? items.length - 1 : this.pendingFocus;
      this.pendingFocus = null;
      items.item(index)?.focus();
    });
  }

  protected toggleMenu(event: Event): void {
    event.stopPropagation();
    if (this.open()) this.closeMenu();
    else this.openMenu();
  }

  protected chooseOption(): void {
    this.open.set(false);
    this.pendingFocus = null;
    this.chosen.emit();
  }

  protected openExtinct(event: MouseEvent): void {
    event.preventDefault();
    this.chooseOption();
    const access = this.extinctAccess.access();
    this.sectionCookies.open(
      'extinct',
      '/extinct/new',
      access?.adminOnly === false && access.allowed,
    );
  }

  @HostListener('keydown', ['$event'])
  protected onMenuKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    if (event.key === 'Escape') {
      if (!this.open()) return;
      event.preventDefault();
      event.stopPropagation();
      this.closeMenu(true);
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const items = this.menuItems();
      if (!this.open() || items.length === 0) {
        this.openMenu(event.key === 'ArrowDown' ? 0 : -1);
        return;
      }
      const current = items.findIndex((item) => item === document.activeElement);
      const next =
        event.key === 'ArrowDown'
          ? (current + 1) % items.length
          : current <= 0
            ? items.length - 1
            : current - 1;
      this.focusMenuItem(items, next);
      return;
    }

    if (event.key !== 'Tab' || !this.open()) return;
    const button = this.toggleButton()?.nativeElement;
    const items = this.menuItems();
    if (!button || items.length === 0) return;
    const sequence = [button, ...items];
    const current = sequence.findIndex((item) => item === document.activeElement);
    if (current < 0) return;
    const nextIndex = current + (event.shiftKey ? -1 : 1);
    if (nextIndex < 0 || nextIndex >= sequence.length) {
      this.closeMenu();
      return;
    }
    event.preventDefault();
    sequence[nextIndex].focus();
  }

  private openMenu(focusIndex: number | null = null): void {
    this.pendingFocus = focusIndex;
    this.open.set(true);
  }

  private closeMenu(returnFocus = false): void {
    this.open.set(false);
    this.pendingFocus = null;
    if (returnFocus) this.toggleButton()?.nativeElement.focus();
  }

  private focusMenuItem(items: readonly HTMLElement[], index: number): void {
    items[index]?.focus();
  }

  private menuItems(): HTMLElement[] {
    const panel = this.panel()?.nativeElement;
    if (!panel) return [];
    return Array.from(panel.querySelectorAll<HTMLElement>('[role="menuitem"]'));
  }
}
