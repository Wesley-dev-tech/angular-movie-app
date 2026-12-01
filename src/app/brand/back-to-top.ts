import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { Icon } from './icon';

/** Show the button once you scrolled this many viewport heights down. */
const SHOW_AFTER_SCREENS = 1.5;

/**
 * "Terug naar boven": a round button in the bottom-right corner that appears after
 * scrolling down and smoothly scrolls back to the top. The scroll position lives in
 * a signal; `visible` is computed from it.
 */
@Component({
  selector: 'app-back-to-top',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:scroll)': 'onScroll()',
    '(window:resize)': 'onResize()',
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
      <app-icon name="arrow-up" size="18px" />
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
      width: 52px;
      height: 52px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: var(--gradient);
      color: #fff;
      box-shadow:
        0 12px 28px -10px rgb(255 122 26 / 0.75),
        inset 0 1px 0 rgb(255 255 255 / 0.35);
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
    .to-top:hover {
      filter: brightness(1.08);
    }
    .to-top:active {
      transform: scale(0.94);
    }
    .to-top app-icon {
      filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.25));
    }
    /* Phones: a bit smaller and closer to the edge, clear of the home bar. */
    @media (max-width: 560px) {
      .to-top {
        right: max(0.875rem, env(safe-area-inset-right));
        bottom: max(0.875rem, calc(env(safe-area-inset-bottom) + 0.5rem));
        width: 46px;
        height: 46px;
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
  protected readonly viewport = signal(typeof window === 'undefined' ? 800 : window.innerHeight);
  protected readonly visible = computed(
    () => this.scrollY() > this.viewport() * SHOW_AFTER_SCREENS,
  );

  protected onScroll(): void {
    this.scrollY.set(window.scrollY);
  }

  protected onResize(): void {
    this.viewport.set(window.innerHeight);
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
