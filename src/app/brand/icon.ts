import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PHOSPHOR, PhosphorName, UiIconName } from './phosphor';

export type IconName = UiIconName | PhosphorName | 'lowlands';

/** One path of a glyph. */
interface GlyphPath {
  readonly d: string;
  /** Duotone fill: painted in --icon-tone (else currentColor) at 20%. */
  readonly tone?: boolean;
  /** A line (stroke) instead of a filled shape: 16 units wide, round ends, as in Phosphor. */
  readonly stroke?: boolean;
  /** A fixed colour (only the flag bands of Lage Landen), softened to sit in the palette. */
  readonly fill?: string;
}

interface Glyph {
  readonly viewBox: string;
  readonly paths: readonly GlyphPath[];
}

const GLYPHS: Record<IconName, Glyph> = {
  ...PHOSPHOR,
  /*
   * Lage Landen, in the Phosphor style (256 grid, 16-unit cream lines, round joins): two
   * crossed flags, a sign of working together. Left the Dutch flag (bands across), right the
   * Belgian flag (bands along the pole, pole in front). The bands carry the real flag colours,
   * softened (see .flag) so they sit in the house style; white is cream, black is deep forest.
   */
  lowlands: {
    viewBox: '0 0 256 256',
    paths: [
      { d: 'M12,32L88,32L96.67,66.67L20.67,66.67Z', fill: '#ae1c28' },
      { d: 'M20.67,66.67L96.67,66.67L105.33,101.33L29.33,101.33Z', fill: '#fefae0' },
      { d: 'M29.33,101.33L105.33,101.33L114,136L38,136Z', fill: '#21468b' },
      { d: 'M168,32L193.33,32L167.33,136L142,136Z', fill: '#0e1308' },
      { d: 'M193.33,32L218.67,32L192.67,136L167.33,136Z', fill: '#fdda24' },
      { d: 'M218.67,32L244,32L218,136L192.67,136Z', fill: '#ef3340' },
      { d: 'M136,224L88,32H12L38,136H114', stroke: true },
      { d: 'M120,224L168,32H244L218,136H142', stroke: true },
    ],
  },
};

/**
 * The app's icons: ONE style everywhere, Phosphor duotone (thin line + soft fill), in
 * currentColor. The soft fill takes --icon-tone (e.g. a theme colour), else currentColor.
 * Icons are square boxes (`size`, default 1.1em), so they always sit in the middle of a button.
 */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[style.--size]': 'size()' },
  template: `
    <svg [attr.viewBox]="glyph().viewBox" focusable="false">
      @for (p of glyph().paths; track $index) {
        <path
          [attr.d]="p.d"
          [class.tone]="p.tone"
          [class.stroke]="p.stroke"
          [class.flag]="!!p.fill"
          [attr.fill]="p.fill ?? null"
        />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      width: var(--size);
      height: var(--size);
      flex: none;
    }
    svg {
      width: 100%;
      height: 100%;
      overflow: visible;
      fill: currentColor;
    }
    .stroke {
      fill: none;
      stroke: currentColor;
      stroke-width: 16;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    /* Flag bands: real colours, a little softer, so they sit in the palette. */
    .flag {
      opacity: 0.85;
    }
    .tone {
      fill: var(--icon-tone, currentColor);
      opacity: 0.2;
    }
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input('1.1em');

  protected readonly glyph = computed(() => GLYPHS[this.name()]);
}
