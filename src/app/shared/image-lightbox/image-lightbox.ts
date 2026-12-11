import { DOCUMENT } from '@angular/common';
import {
  Component,
  ElementRef,
  OnDestroy,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { AnimalImage } from '../../animal-model/animal-image.model';
import { photoSource, PhotoSource } from '../photo-source';
import { ImageCredit } from '../image-credit/image-credit';

export type ImageLightboxImage = Pick<
  AnimalImage,
  | 'id'
  | 'url'
  | 'caption'
  | 'attribution'
  | 'sourcePageUrl'
  | 'licenseName'
  | 'licenseUrl'
  | 'media'
>;

type Point = { x: number; y: number };
type PointerState = Point & { start: Point; moved: boolean };

@Component({
  selector: 'app-image-lightbox',
  imports: [ImageCredit],
  templateUrl: './image-lightbox.html',
  styleUrl: './image-lightbox.css',
})
export class ImageLightbox implements OnDestroy {
  image = input<ImageLightboxImage | null>(null);
  animalName = input('');
  imageCount = input(0);
  captionVisible = input(false);
  counter = input('');
  counterLabel = input('');

  previous = output<void>();
  next = output<void>();
  imageError = output<number>();

  readonly zoom = signal(1);
  readonly pan = signal<Point>({ x: 0, y: 0 });
  readonly isOpen = signal(false);

  protected photoSourceFor(image: ImageLightboxImage): PhotoSource | null {
    return photoSource(image.url, image.media);
  }

  private readonly document = inject(DOCUMENT);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');
  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  private readonly imageElement = viewChild<ElementRef<HTMLImageElement>>('imageElement');
  private opener: HTMLElement | null = null;
  private previousOverflow = '';
  private pointers = new Map<number, PointerState>();
  private pinchDistance = 0;
  private pinchZoom = 1;
  private drag: { id: number; start: Point; pan: Point; moved: boolean } | null = null;
  private suppressStageClickUntil = 0;
  private lastTap: { at: number; point: Point } | null = null;
  private touchTapAt = 0;

  openFrom(opener: HTMLElement): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open || !this.image()) return;
    this.opener = opener;
    this.previousOverflow = this.document.body.style.overflow;
    this.document.body.style.overflow = 'hidden';
    this.resetView();
    dialog.showModal();
    this.isOpen.set(true);
    this.closeButton().nativeElement.focus();
  }

  close(): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open) dialog.close();
    this.finishClose();
  }

  ngOnDestroy(): void {
    if (this.isOpen()) this.close();
  }

  onNativeCancel(event: Event): void {
    event.preventDefault();
    this.close();
  }

  onDialogClosed(): void {
    if (this.dialog().nativeElement.open) return;
    this.finishClose();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  onStageClick(event: MouseEvent): void {
    if (event.target === this.imageElement()?.nativeElement) return;
    if (event.detail > 0 && Date.now() <= this.suppressStageClickUntil) {
      this.suppressStageClickUntil = 0;
      return;
    }
    this.close();
  }

  onKeydown(event: KeyboardEvent): void {
    const zoomInKey = event.key === '+' || event.key === '=';
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      (event.shiftKey && !zoomInKey) ||
      (event.target instanceof Element && event.target.matches('input, textarea, select'))
    ) {
      return;
    }
    if (event.key === 'ArrowLeft' && this.imageCount() > 1) {
      event.preventDefault();
      this.previous.emit();
    } else if (event.key === 'ArrowRight' && this.imageCount() > 1) {
      event.preventDefault();
      this.next.emit();
    } else if (zoomInKey) {
      event.preventDefault();
      this.zoomIn();
    } else if (event.key === '-') {
      event.preventDefault();
      this.zoomOut();
    } else if (event.key === '0') {
      event.preventDefault();
      this.resetView();
    }
  }

  zoomIn(): void {
    this.setZoom(this.zoom() + 0.25);
  }

  zoomOut(): void {
    this.setZoom(this.zoom() - 0.25);
  }

  resetView(): void {
    this.zoom.set(1);
    this.pan.set({ x: 0, y: 0 });
    this.drag = null;
    this.pinchDistance = 0;
    this.pointers.clear();
    this.lastTap = null;
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.setZoom(this.zoom() + (event.deltaY < 0 ? 0.25 : -0.25));
  }

  onDragStart(event: DragEvent): void {
    event.preventDefault();
  }

  onPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'touch') {
      this.pointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
        start: { x: event.clientX, y: event.clientY },
        moved: false,
      });
      if (this.pointers.size > 1) {
        for (const pointer of this.pointers.values()) pointer.moved = true;
        this.drag = null;
        this.pinchDistance = this.pointerDistance();
        this.pinchZoom = this.zoom();
        this.lastTap = null;
      }
      this.stage()?.nativeElement.setPointerCapture?.(event.pointerId);
      return;
    }
    if (event.pointerType === 'mouse') {
      event.preventDefault();
      if (this.zoom() > 1) {
        this.drag = {
          id: event.pointerId,
          start: { x: event.clientX, y: event.clientY },
          pan: this.pan(),
          moved: false,
        };
        this.stage()?.nativeElement.setPointerCapture?.(event.pointerId);
      }
    }
  }

  onPointerMove(event: PointerEvent): void {
    const pointer = this.pointers.get(event.pointerId);
    if (pointer) {
      const movement = Math.hypot(event.clientX - pointer.start.x, event.clientY - pointer.start.y);
      const deltaX = event.clientX - pointer.x;
      const deltaY = event.clientY - pointer.y;
      if (movement > 6) pointer.moved = true;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (this.pointers.size > 1) {
        const distance = this.pointerDistance();
        if (this.pinchDistance > 0) this.setZoom(this.pinchZoom * (distance / this.pinchDistance));
      } else if (this.zoom() > 1 && pointer.moved) {
        this.setPan({
          x: this.pan().x + deltaX,
          y: this.pan().y + deltaY,
        });
      }
      return;
    }
    if (this.drag?.id === event.pointerId) {
      if (Math.hypot(event.clientX - this.drag.start.x, event.clientY - this.drag.start.y) > 6) {
        this.drag.moved = true;
      }
      this.setPan({
        x: this.drag.pan.x + event.clientX - this.drag.start.x,
        y: this.drag.pan.y + event.clientY - this.drag.start.y,
      });
    }
  }

  onPointerUp(event: PointerEvent): void {
    const pointer = this.pointers.get(event.pointerId);
    if (pointer) {
      const pointerCount = this.pointers.size;
      this.pointers.delete(event.pointerId);
      if (this.pointers.size < 2) this.pinchDistance = 0;
      if (pointer.moved) this.suppressStageClickUntil = Date.now() + 500;
      if (pointerCount === 1 && !pointer.moved) this.recordTap(pointer);
      return;
    }
    if (this.drag?.id === event.pointerId) {
      if (this.drag.moved) this.suppressStageClickUntil = Date.now() + 500;
      this.drag = null;
    }
  }

  onPointerCancel(event: PointerEvent): void {
    this.pointers.delete(event.pointerId);
    for (const pointer of this.pointers.values()) pointer.moved = true;
    if (this.pointers.size < 2) this.pinchDistance = 0;
    if (this.drag?.id === event.pointerId) this.drag = null;
    this.lastTap = null;
  }

  onDoubleClick(event: MouseEvent): void {
    if (Date.now() - this.touchTapAt < 500) return;
    event.preventDefault();
    this.toggleDoubleTapZoom();
  }

  imageTransform(): string {
    const { x, y } = this.pan();
    return `translate(${x}px, ${y}px) scale(${this.zoom()})`;
  }

  private finishClose(): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.restoreOverflow();
    this.resetView();
    this.pointers.clear();
    const opener = this.opener;
    this.opener = null;
    if (opener?.isConnected) opener.focus();
  }

  private restoreOverflow(): void {
    this.document.body.style.overflow = this.previousOverflow;
  }

  private setZoom(value: number): void {
    const zoom = Math.max(1, Math.min(4, Math.round(value * 100) / 100));
    this.zoom.set(zoom);
    if (zoom === 1) this.pan.set({ x: 0, y: 0 });
    else this.setPan(this.pan());
  }

  private setPan(value: Point): void {
    const stage = this.stage()?.nativeElement;
    const image = this.imageElement()?.nativeElement;
    if (!stage || !image) {
      this.pan.set(value);
      return;
    }
    const zoom = this.zoom();
    const maxX = Math.max(0, (image.clientWidth * zoom - stage.clientWidth) / 2);
    const maxY = Math.max(0, (image.clientHeight * zoom - stage.clientHeight) / 2);
    this.pan.set({
      x: Math.max(-maxX, Math.min(maxX, value.x)),
      y: Math.max(-maxY, Math.min(maxY, value.y)),
    });
  }

  private pointerDistance(): number {
    const [first, second] = [...this.pointers.values()];
    return Math.hypot(second.x - first.x, second.y - first.y);
  }

  private recordTap(pointer: PointerState): void {
    const now = Date.now();
    this.touchTapAt = now;
    if (
      this.lastTap &&
      now - this.lastTap.at < 350 &&
      Math.hypot(pointer.x - this.lastTap.point.x, pointer.y - this.lastTap.point.y) < 32
    ) {
      this.toggleDoubleTapZoom();
      this.lastTap = null;
    } else {
      this.lastTap = { at: now, point: { x: pointer.x, y: pointer.y } };
    }
  }

  private toggleDoubleTapZoom(): void {
    if (this.zoom() === 1) this.setZoom(2);
    else this.resetView();
  }
}
