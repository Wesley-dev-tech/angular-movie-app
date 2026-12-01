import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../brand/icon';

/** Pixels the pointer must move before a press becomes a drag (so clicks still work). */
const DRAG_THRESHOLD = 6;

/**
 * A titled, horizontally scrolling row. Put the items inside it as content.
 *
 * Scrolls with: the arrow buttons, the mouse wheel (vertical wheel scrolls the row
 * until its end, then the page carries on), click-and-drag, touch and the scrollbar.
 * The scroll position lives in signals, so the arrows know when to switch off.
 */
@Component({
  selector: 'app-scroll-row',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section [attr.aria-label]="heading()">
      <header>
        <div>
          <h2>{{ heading() }}</h2>
          @if (subtitle()) {
            <p>{{ subtitle() }}</p>
          }
        </div>
        <div class="arrows">
          <button
            type="button"
            class="arrow"
            [disabled]="!canPrev()"
            (click)="page(-1)"
            [attr.aria-label]="prevLabel()"
          >
            <app-icon name="chevron-left" size="20px" />
          </button>
          <button
            type="button"
            class="arrow"
            [disabled]="!canNext()"
            (click)="page(1)"
            [attr.aria-label]="nextLabel()"
          >
            <app-icon name="chevron-right" size="20px" />
          </button>
        </div>
      </header>

      <div
        #track
        class="track"
        [class.dragging]="dragging()"
        [class.fade-start]="canPrev()"
        [class.fade-end]="canNext()"
        (scroll)="measure()"
        (wheel)="onWheel($event)"
        (pointerdown)="onPointerDown($event)"
        (pointermove)="onPointerMove($event)"
        (pointerup)="endDrag()"
        (pointerleave)="endDrag()"
        (dragstart)="$event.preventDefault()"
      >
        <ng-content />
      </div>
    </section>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 0.75rem;
    }
    h2 {
      margin: 0;
      font-size: 1.35rem;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    p {
      margin: 0.1rem 0 0;
      color: var(--text-muted);
      font-size: 0.92rem;
    }
    .arrows {
      display: flex;
      gap: 0.4rem;
    }
    .arrow {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border: 1px solid var(--border);
      border-radius: 50%;
      background: var(--bg-raised);
      font-size: 1.5rem;
      line-height: 1;
      cursor: pointer;
      transition:
        background 0.2s,
        border-color 0.2s,
        opacity 0.2s;
    }
    .arrow:hover:not(:disabled) {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--accent-ink);
    }
    .arrow:disabled {
      opacity: 0.3;
      cursor: default;
    }
    .track {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: clamp(140px, 17vw, 200px);
      gap: 1.1rem;
      /* Bleed to the screen edge, so posters scroll in from the side. */
      margin: 0 calc(-1 * var(--gutter));
      padding: 0.75rem var(--gutter) 1.25rem;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scroll-snap-type: x proximity;
      scroll-padding-inline: var(--gutter);
      scrollbar-width: thin;
      scrollbar-color: rgb(255 255 255 / 0.18) transparent;
      cursor: grab;
      --fade-start: 0px;
      --fade-end: 0px;
      mask-image: linear-gradient(
        to right,
        transparent,
        #000 var(--fade-start),
        #000 calc(100% - var(--fade-end)),
        transparent
      );
    }
    .track.fade-start {
      --fade-start: 3rem;
    }
    .track.fade-end {
      --fade-end: 3rem;
    }
    .track.dragging {
      cursor: grabbing;
      scroll-snap-type: none;
      user-select: none;
    }
  `,
})
export class ScrollRow {
  readonly heading = input.required<string>();
  readonly subtitle = input('');
  readonly prevLabel = input('Naar links scrollen');
  readonly nextLabel = input('Naar rechts scrollen');

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');

  private readonly position = signal(0);
  private readonly maxPosition = signal(0);
  protected readonly canPrev = computed(() => this.position() > 4);
  protected readonly canNext = computed(() => this.position() < this.maxPosition() - 4);

  protected readonly dragging = signal(false);
  private press: { x: number; scrollLeft: number; id: number } | null = null;
  private suppressClick = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.track().nativeElement;
      this.measure();
      // Tiles change size while posters load, and the window can be resized.
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(el);
      for (const child of Array.from(el.children)) observer.observe(child);
      // A click that ends a drag must not open the card underneath.
      const onClick = (e: MouseEvent) => {
        if (this.suppressClick) {
          e.preventDefault();
          e.stopPropagation();
          this.suppressClick = false;
        }
      };
      el.addEventListener('click', onClick, true);
      destroyRef.onDestroy(() => {
        observer.disconnect();
        el.removeEventListener('click', onClick, true);
      });
    });
  }

  protected measure(): void {
    const el = this.track().nativeElement;
    this.position.set(el.scrollLeft);
    this.maxPosition.set(el.scrollWidth - el.clientWidth);
  }

  protected page(direction: 1 | -1): void {
    const el = this.track().nativeElement;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: 'smooth' });
  }

  /** Vertical wheel scrolls the row sideways, until its end; then the page scrolls on. */
  protected onWheel(event: WheelEvent): void {
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return; // trackpad: native
    const el = this.track().nativeElement;
    const max = el.scrollWidth - el.clientWidth;
    const atStart = el.scrollLeft <= 0 && event.deltaY < 0;
    const atEnd = el.scrollLeft >= max - 1 && event.deltaY > 0;
    if (max <= 0 || atStart || atEnd) return;
    event.preventDefault();
    el.scrollLeft += event.deltaY;
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || event.button !== 0) return; // touch scrolls natively
    this.press = {
      x: event.clientX,
      scrollLeft: this.track().nativeElement.scrollLeft,
      id: event.pointerId,
    };
  }

  protected onPointerMove(event: PointerEvent): void {
    if (!this.press) return;
    const dx = event.clientX - this.press.x;
    if (!this.dragging() && Math.abs(dx) < DRAG_THRESHOLD) return;
    if (!this.dragging()) {
      this.dragging.set(true);
      this.track().nativeElement.setPointerCapture(this.press.id);
    }
    this.track().nativeElement.scrollLeft = this.press.scrollLeft - dx;
  }

  protected endDrag(): void {
    if (this.dragging()) {
      this.suppressClick = true;
      this.dragging.set(false);
      // If no click follows (released outside a card), stop suppressing.
      setTimeout(() => (this.suppressClick = false));
    }
    this.press = null;
  }
}
