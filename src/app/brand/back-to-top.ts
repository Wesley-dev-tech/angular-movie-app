import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { Icon } from './icon';

/** Show the button once you scrolled this far: about when the search bar leaves the screen. */
const SHOW_AFTER_PX = 400;

/**
 * "Terug naar boven": a round button in the bottom-right corner that appears as soon as
 * you scrolled a bit (400px) and smoothly scrolls back to the top. The scroll position lives in
 * a signal; `visible` is computed from it.
 */
@Component({
  selector: 'app-back-to-top',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:scroll)': 'onScroll()',
  },
  template: `
    <button
      type="button"
      class="to-top"
      [class.visible]="visible()"
      [attr.aria-hidden]="!visible()"
      [attr.tabindex]="visible() ? 0 : -1"
      aria-label="Terug naar boven"
      title="Terug naar boven"
      (click)="toTop()"
    >
      <app-icon name="arrow-up" size="1em" />
    </button>
  `,
  styles: `
    .to-top {
      position: fixed;
      right: max(1.25rem, env(safe-area-inset-right));
      bottom: max(1.25rem, env(safe-area-inset-bottom));
      z-index: 40;
      display: grid;
      place-items: center;
      /* A round icon button like every other one: --icon-btn, the arrow 15px (phones: below). */
      width: var(--icon-btn);
      height: var(--icon-btn);
      font-size: 15px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      /* Liquid glass with a light orange tint and an orange arrow: noticeable, not loud. */
      background: rgb(188 108 37 / 0.16);
      box-shadow:
        inset 0 0 0 1px rgb(188 108 37 / 0.35),
        inset 0 1px 0 rgb(254 250 224 / 0.3),
        var(--shadow-soft);
      -webkit-backdrop-filter: var(--glass-blur);
      backdrop-filter: var(--glass-blur);
      color: var(--orange);
      cursor: pointer;
      opacity: 0;
      transform: translateY(16px) scale(0.9);
      pointer-events: none;
      transition:
        opacity 0.25s,
        transform 0.25s cubic-bezier(0.3, 1.4, 0.5, 1);
    }
    .to-top.visible {
      opacity: 1;
      transform: none;
      pointer-events: auto;
    }
    @media (hover: hover) {
      .to-top:hover {
        background: rgb(188 108 37 / 0.26);
        box-shadow:
          inset 0 0 0 1px rgb(188 108 37 / 0.55),
          inset 0 1px 0 rgb(254 250 224 / 0.45),
          var(--shadow-soft);
        color: #fefae0;
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .to-top[data-touch] {
      background: rgb(188 108 37 / 0.26);
      box-shadow:
        inset 0 0 0 1px rgb(188 108 37 / 0.55),
        inset 0 1px 0 rgb(254 250 224 / 0.45),
        var(--shadow-soft);
      color: #fefae0;
    }
    .to-top:active,
    .to-top[data-touch] {
      transform: scale(0.94);
    }
    .to-top app-icon {
      filter: drop-shadow(0 1px 1px rgb(14 19 8 / 0.25));
    }
    /* Phones: closer to the edge, clear of the home bar. */
    @media (max-width: 560px) {
      .to-top {
        right: max(0.875rem, env(safe-area-inset-right));
        bottom: max(0.875rem, calc(env(safe-area-inset-bottom) + 0.5rem));
      }
    }
    /*
     * Phones and other touch screens: clearly bigger (--to-top-touch, 52px against the 44px
     * header menu), so it is in proportion with the posters it floats over and easy to hit
     * with a thumb. The arrow grows along.
     */
    @media (max-width: 560px), (pointer: coarse) {
      .to-top {
        width: var(--to-top-touch);
        height: var(--to-top-touch);
        font-size: 22px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .to-top {
        transition: none;
      }
    }
  `,
})
export class BackToTop {
  protected readonly scrollY = signal(0);
  protected readonly visible = computed(() => this.scrollY() > SHOW_AFTER_PX);

  protected onScroll(): void {
    this.scrollY.set(window.scrollY);
  }

  protected toTop(): void {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    // Keyboard and screen-reader users continue at the top of the page.
    const main = document.querySelector<HTMLElement>('main');
    if (main) {
      main.setAttribute('tabindex', '-1');
      main.focus({ preventScroll: true });
    }
  }
}
