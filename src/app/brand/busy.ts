import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Logo } from './logo';

/**
 * "The app is busy": the compass with its turning needle on a round glass tile, in front of
 * the page, in the middle of the screen. It is there while a search is being read and gone
 * the moment everything is in. It never catches a click or a tap: what is below stays usable.
 */
@Component({
  selector: 'app-busy',
  imports: [Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status' },
  template: `<app-logo [size]="44" [spinning]="true" label="Bezig met zoeken" />`,
  styles: `
    :host {
      position: fixed;
      top: 50%;
      left: 50%;
      z-index: 50; /* in front of the page and the back-to-top button, behind an open menu */
      display: grid;
      place-items: center;
      width: 88px;
      height: 88px;
      margin: -44px 0 0 -44px;
      border-radius: 50%;
      /* Dark glass, so the compass reads on any poster behind it. */
      background: rgb(14 19 8 / 0.62);
      box-shadow: var(--glass-edge), var(--shadow);
      -webkit-backdrop-filter: var(--glass-blur);
      backdrop-filter: var(--glass-blur);
      pointer-events: none;
      /* A search that answers at once never shows it: it only appears after a short moment. */
      animation: appear 0.2s ease-out 0.15s both;
    }
    @keyframes appear {
      from {
        opacity: 0;
        scale: 0.9;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        animation-duration: 0.01s;
      }
    }
  `,
})
export class Busy {}
