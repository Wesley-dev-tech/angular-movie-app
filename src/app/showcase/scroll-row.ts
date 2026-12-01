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
 * Scrolls with: the arrow buttons, click-and-drag, swiping on touch screens, a
 * trackpad's sideways swipe and the scrollbar. The mouse wheel is left alone on
 * purpose, so it always scrolls the page.
 * The scroll position lives in signals, so the arrows know when to switch off.
 */
@Component({
  selector: 'app-scroll-row',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section [attr.aria-label]="heading()">
      <header>
        <div class="titles">
          <h2>
            @if (emoji(); as e) {
              <span
                class="heading-badge"
                aria-hidden="true"
                [style.--tint-a]="tint()?.[0]"
                [style.--tint-b]="tint()?.[1]"
              >
                @if (flags(); as fs) {
                  <span class="flags">
                    @for (f of fs; track $index) {
                      <span class="flag" [style.background]="f"></span>
                    }
                  </span>
                } @else {
                  {{ e }}
                }
              </span>
            }
            <span>{{ heading() }}</span>
          </h2>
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
    /*
     * The header lines up with the page container. The track bleeds into the
     * gutter on both sides (negative margin, same padding), so posters scroll in
     * from the screen edge while the first card still lines up with the title.
     * The host is a size container: card widths are a share of the row's width.
     */
    :host {
      --gap: 1.1rem;
      display: block;
      min-width: 0;
      container-type: inline-size;
    }
    header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 0.35rem;
    }
    .titles {
      min-width: 0;
    }
    h2 {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin: 0;
      font-size: 1.35rem;
      font-weight: 800;
      line-height: 1.2;
      letter-spacing: -0.02em;
    }
    /* Same badge as the theme tiles, smaller: emoji on a soft tint of the theme colour. */
    .heading-badge {
      display: inline-grid;
      flex: none;
      place-items: center;
      width: 34px;
      height: 34px;
      border: 1px solid color-mix(in srgb, var(--tint-a, var(--orange)) 45%, transparent);
      border-radius: 10px;
      background: linear-gradient(
        135deg,
        color-mix(in srgb, var(--tint-a, var(--orange)) 32%, transparent),
        color-mix(in srgb, var(--tint-b, var(--sun)) 14%, transparent)
      );
      font-family: var(--font-emoji);
      font-size: 18px;
      line-height: 1;
    }
    .flags {
      position: relative;
      width: 24px;
      height: 19px;
    }
    .flags .flag {
      position: absolute;
    }
    .flags .flag:first-child {
      top: 0;
      left: 0;
      rotate: -8deg;
      scale: 0.85;
      filter: brightness(0.7) saturate(0.85);
    }
    .flags .flag:last-child {
      right: 0;
      bottom: 0;
      rotate: 4deg;
    }
    .flag {
      position: relative;
      width: 16px;
      height: 11px;
      overflow: hidden;
      border-radius: 3px;
      box-shadow: 0 1px 4px rgb(0 0 0 / 0.35);
    }
    .flag::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(
        160deg,
        rgb(255 255 255 / 0.3),
        transparent 45%,
        rgb(0 0 0 / 0.15)
      );
    }
    p {
      margin: 0.2rem 0 0;
      color: var(--text-muted);
      font-size: 0.92rem;
      line-height: 1.4;
    }
    .arrows {
      display: flex;
      flex: none;
      gap: 0.4rem;
    }
    .arrow {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      padding: 0;
      border: 1px solid var(--border);
      border-radius: 50%;
      background: var(--bg-raised);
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
      --fade: calc(var(--gutter) + 1.5rem);
      --fade-start: 0px;
      --fade-end: 0px;
      display: grid;
      grid-auto-flow: column;
      /* Wide screens: exactly 6 cards fill the container; narrower ones show a peek of the next. */
      /* 5 cards fill the width on desktop; never smaller than 170px (tablets show ~4). */
      grid-auto-columns: clamp(170px, (100cqi - 4 * var(--gap)) / 5, 280px);
      gap: var(--gap);
      /* Bleed to the screen edge, so posters scroll in from the side. */
      margin-inline: calc(-1 * var(--gutter));
      /* Room above and below for the hover lift and the card shadow. */
      padding: 0.75rem var(--gutter) 1.25rem;
      overflow-x: auto;
      overflow-y: hidden;
      overscroll-behavior-x: contain;
      touch-action: pan-x pan-y; /* fingers scroll sideways (row) and up/down (page) */
      -webkit-overflow-scrolling: touch;
      scroll-snap-type: x proximity;
      scroll-padding-inline: var(--gutter);
      scrollbar-width: thin;
      scrollbar-color: rgb(255 255 255 / 0.18) transparent;
      cursor: grab;
      mask-image: linear-gradient(
        to right,
        transparent,
        #000 var(--fade-start),
        #000 calc(100% - var(--fade-end)),
        transparent
      );
    }
    /* Every card (showcase tiles or movie cards) snaps to the container edge. */
    .track > ::ng-deep * {
      min-width: 0;
      scroll-snap-align: start;
    }
    .track.fade-start {
      --fade-start: var(--fade);
    }
    .track.fade-end {
      --fade-end: var(--fade);
    }
    /* Touch screens: you swipe, so no arrows, no grab cursor, no scrollbar; snap per poster. */
    @media (hover: none) {
      .arrows {
        display: none;
      }
      .track {
        cursor: auto;
        scroll-snap-type: x mandatory;
        scrollbar-width: none;
      }
      .track::-webkit-scrollbar {
        display: none;
      }
    }
    .track.dragging {
      cursor: grabbing;
      scroll-snap-type: none;
      user-select: none;
    }
    /* Phones: about 2 cards in view, the edge of the next one invites a swipe. */
    @media (max-width: 560px) {
      :host {
        --gap: 0.75rem;
      }
      header {
        margin-bottom: 0.15rem;
      }
      h2 {
        font-size: 1.15rem;
      }
      p {
        font-size: 0.85rem;
      }
      .track {
        grid-auto-columns: calc((100cqi + var(--gutter) - 2 * var(--gap)) / 2.15);
        padding-block: 0.6rem 1rem;
      }
    }
  `,
})
export class ScrollRow {
  readonly heading = input.required<string>();
  /** Optional emoji, shown in a badge in the theme colour before the heading. */
  readonly emoji = input<string | undefined>(undefined);
  /** Optional CSS-drawn flags shown instead of the emoji (flag emoji don't render on Windows). */
  readonly flags = input<readonly string[] | undefined>(undefined);
  /** Badge colours for the icon (gradient from → to); orange → sun when not set. */
  readonly tint = input<readonly [string, string] | undefined>(undefined);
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

  /**
   * Pages by the cards that are fully in view (row width without the gutters, plus
   * one gap), so the next card lands exactly where the first one was.
   */
  protected page(direction: 1 | -1): void {
    const el = this.track().nativeElement;
    const style = getComputedStyle(el);
    const step =
      el.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight) +
      (parseFloat(style.columnGap) || 0);
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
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
