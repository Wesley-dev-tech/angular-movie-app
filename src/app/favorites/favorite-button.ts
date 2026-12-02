import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MovieSummary } from '../api/movie.models';
import { FavoritesStore } from './favorites.store';

/** Heart toggle. `icon` sits on a poster; `full` is a wide button with a label. */
@Component({
  selector: 'app-favorite-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      [class]="variant()"
      [class.on]="active()"
      [attr.aria-pressed]="active()"
      [attr.aria-label]="label()"
      [title]="label()"
      (click)="toggle($event)"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z"
        />
      </svg>
      @if (variant() === 'full') {
        <span class="long">{{ active() ? 'Bewaard als favoriet' : 'Bewaar als favoriet' }}</span>
        @if (shortOnPhone()) {
          <span class="short">{{ active() ? 'Bewaard' : 'Bewaren' }}</span>
        }
      }
    </button>
  `,
  styles: `
    .short {
      display: none;
    }
    @media (max-width: 640px) {
      .long:has(+ .short) {
        display: none;
      }
      .short {
        display: inline;
      }
    }
    :host {
      display: contents;
    }
    button {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      /* Liquid glass, a little darker so the heart stays readable on bright posters. */
      border: 1px solid transparent;
      background: rgb(40 54 24 / 0.35);
      box-shadow: var(--glass-rest-shadow);
      -webkit-backdrop-filter: var(--glass-blur);
      backdrop-filter: var(--glass-blur);
      color: var(--text);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition:
        transform 0.2s,
        background 0.2s,
        border-color 0.2s;
    }
    /*
     * Hover: liquid glass, like every highlight in the app. Only the saved heart on a poster
     * keeps its solid orange (it shrinks a little when pressed, see .icon:active).
     */
    @media (hover: hover) {
      button:hover:not(.icon.on) {
        border-color: transparent;
        background: var(--glass-bg);
        box-shadow: var(--glass-shadow);
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    button[data-touch]:not(.icon.on) {
      border-color: transparent;
      background: var(--glass-bg);
      box-shadow: var(--glass-shadow);
    }
    .icon {
      width: var(--icon-btn);
      height: var(--icon-btn);
      padding: 0;
      border-radius: 50%;
    }
    /* A 44px touch area around the smaller round icon. */
    .icon::after {
      content: '';
      position: absolute;
      inset: -4px;
      border-radius: 50%;
    }
    .icon:active,
    .icon[data-touch] {
      transform: scale(0.9);
    }
    .full {
      border-color: transparent;
      background: var(--glass-rest);
      box-shadow: var(--glass-rest-shadow);
      -webkit-backdrop-filter: var(--glass-blur);
      backdrop-filter: var(--glass-blur);
      width: 100%;
      min-width: 0;
      min-height: var(--btn-h);
      padding: 0.6rem 1.1rem;
      border-radius: 999px;
      font-weight: 600;
      line-height: 1.2;
      text-align: center;
    }
    .full:active,
    .full[data-touch] {
      transform: scale(0.97);
    }
    /* The label always stays on one line (where two buttons do not fit, they stack). */
    .full span {
      white-space: nowrap;
    }
    svg {
      flex: none;
      width: 18px;
      height: 18px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linejoin: round;
    }
    /* Saved, on a poster: a solid orange heart that stands out on the image. */
    .icon.on {
      border-color: transparent;
      background: var(--orange);
      color: #fefae0;
    }
    /*
     * Saved, as a wide button (detail page, In de kijker): quiet on purpose, so the orange
     * primary button next to it stays the only call to action. Dark pill, thin orange
     * border, orange heart, normal text colour.
     */
    .full.on {
      color: var(--text);
    }
    .full.on svg {
      color: var(--orange);
    }
    .on svg {
      fill: currentColor;
      animation: pop 0.35s cubic-bezier(0.3, 1.6, 0.5, 1);
    }
    @keyframes pop {
      from {
        transform: scale(0.4);
      }
    }
  `,
})
export class FavoriteButton {
  private readonly store = inject(FavoritesStore);

  readonly movie = input.required<MovieSummary>();
  readonly variant = input<'icon' | 'full'>('icon');
  /** On phones show "Bewaren" / "Bewaard" instead of the long label (e.g. next to another button). */
  readonly shortOnPhone = input(false);

  protected readonly active = computed(() => this.store.ids().has(this.movie().imdbId));
  protected readonly label = computed(() =>
    this.active()
      ? `${this.movie().title} uit je favorieten halen`
      : `${this.movie().title} toevoegen aan je favorieten`,
  );

  protected toggle(event: Event): void {
    // The button can sit inside a clickable card: do not open the detail page.
    event.preventDefault();
    event.stopPropagation();
    this.store.toggle(this.movie());
  }
}
