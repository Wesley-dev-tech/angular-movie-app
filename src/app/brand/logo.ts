import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The Filmkompas compass mark. The needle points north-east (35°): forward-looking.
 * `spinning` turns the needle while something loads (used as the brand's spinner).
 */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--size.px]': 'size()',
    '[class.spinning]': 'spinning()',
    role: 'img',
    '[attr.aria-label]': 'label()',
  },
  template: `
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle class="ring" cx="16" cy="16" r="13" />
      <path class="tick" d="M16 1.8v2.6M16 27.6v2.6M1.8 16h2.6M27.6 16h2.6" />
      <g class="needle">
        <path class="north" d="M16 5.5 19.2 16h-6.4z" />
        <path class="south" d="M12.8 16h6.4L16 26.5z" />
      </g>
      <circle class="hub" cx="16" cy="16" r="1.7" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      width: var(--size);
      height: var(--size);
      flex: none;
    }
    svg {
      width: 100%;
      height: 100%;
      overflow: visible;
      transition: filter 0.3s;
    }
    .ring {
      fill: rgb(254 250 224 / 0.06);
      stroke: var(--mist);
      stroke-width: 2;
    }
    .tick {
      stroke: var(--mist);
      stroke-width: 1.6;
      stroke-linecap: round;
      opacity: 0.55;
    }
    .needle {
      transform-origin: 16px 16px;
      rotate: 35deg;
      transition: rotate 0.6s cubic-bezier(0.3, 1.5, 0.5, 1);
    }
    .north {
      fill: var(--orange);
    }
    .south {
      fill: var(--mist);
    }
    .hub {
      fill: var(--midnight);
    }
    @media (hover: hover) {
      :host(:hover) .needle {
        rotate: 395deg;
      }
      :host(:hover) svg {
        filter: drop-shadow(var(--shadow-icon));
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    :host([data-touch]) .needle {
      rotate: 395deg;
    }
    :host([data-touch]) svg {
      filter: drop-shadow(var(--shadow-icon));
    }
    :host(.spinning) .needle {
      animation: seek 1.1s cubic-bezier(0.45, 0, 0.55, 1) infinite;
    }
    @keyframes seek {
      to {
        rotate: 395deg;
      }
    }
  `,
})
export class Logo {
  readonly size = input(28);
  readonly spinning = input(false);
  readonly label = input('Filmkompas');
}
