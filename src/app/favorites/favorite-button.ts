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
      border: 1px solid rgb(255 255 255 / 0.16);
      background: rgb(7 14 34 / 0.6);
      backdrop-filter: blur(8px);
      color: var(--text);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition:
        transform 0.2s,
        background 0.2s,
        border-color 0.2s;
    }
    @media (hover: hover) {
      button:hover {
        border-color: rgb(255 122 26 / 0.7);
      }
    }
    .icon {
      width: 36px;
      height: 36px;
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
    .icon:active {
      transform: scale(0.9);
    }
    .full {
      width: 100%;
      min-width: 0;
      min-height: 44px;
      padding: 0.6rem 1.1rem;
      border-radius: 999px;
      font-weight: 600;
      line-height: 1.2;
      text-align: center;
    }
    .full:active {
      transform: scale(0.97);
    }
    /* In a narrow column the label may wrap rather than overflow the pill. */
    .full span {
      min-width: 0;
      text-wrap: balance;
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
      background: var(--accent-2);
      color: #fff;
      box-shadow: 0 8px 24px -8px rgb(255 122 26 / 0.8);
    }
    /*
     * Saved, as a wide button (detail page, In de kijker): quiet on purpose, so the orange
     * primary button next to it stays the only call to action. Dark pill, thin orange
     * border, orange heart, normal text colour.
     */
    .full.on {
      border-color: rgb(255 122 26 / 0.55);
      background: rgb(255 122 26 / 0.08);
      color: var(--text);
      box-shadow: none;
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
