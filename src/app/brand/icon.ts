import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { IconDefinition } from '@fortawesome/fontawesome-common-types';
import {
  faHeart as faHeartOutline,
  faStar as faStarOutline,
} from '@fortawesome/free-regular-svg-icons';
import {
  faArrowLeft,
  faArrowRight,
  faArrowUpRightFromSquare,
  faBicycle,
  faCalendarDays,
  faChampagneGlasses,
  faCheck,
  faChevronLeft,
  faChevronRight,
  faClapperboard,
  faFaceGrinSquintTears,
  faFilter,
  faFingerprint,
  faHatWizard,
  faHeart,
  faHouse,
  faJetFighter,
  faMagnifyingGlass,
  faPlay,
  faSkull,
  faStar,
  faTv,
  faUserAstronaut,
  faVideo,
  faWandMagicSparkles,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';

export type IconName =
  // UI
  | 'chevron-left'
  | 'chevron-right'
  | 'arrow-left'
  | 'arrow-right'
  | 'close'
  | 'search'
  | 'external'
  | 'home'
  | 'heart'
  | 'heart-outline'
  | 'star'
  | 'star-outline'
  | 'check'
  | 'play'
  | 'calendar'
  | 'filter'
  // themes
  | 'theme-movies'
  | 'theme-series'
  | 'theme-scifi'
  | 'theme-lowlands'
  | 'theme-animation'
  | 'theme-crime'
  | 'theme-comedy'
  | 'theme-horror'
  | 'theme-romance'
  | 'theme-documentary'
  | 'theme-war'
  | 'theme-fantasy'
  // brand
  | 'compass'
  | 'spotlight'
  | 'reel'
  | 'ticket'
  | 'popcorn';

/** One path of a glyph. Accent paths are painted in compass orange (see .accent below). */
interface GlyphPath {
  readonly d: string;
  readonly accent?: boolean;
  readonly opacity?: number;
}

interface Glyph {
  readonly viewBox: string;
  readonly paths: readonly GlyphPath[];
}

/**
 * Font Awesome Free icon definition -> glyph. Only the icons imported above end up in
 * the bundle. Duotone data ([secondary, primary]) gets FA's 40% opacity on the secondary.
 */
function fa(def: IconDefinition): Glyph {
  const [width, height, , , data] = def.icon;
  const paths: GlyphPath[] = Array.isArray(data)
    ? data.map((d, i) => (i === 0 && data.length > 1 ? { d, opacity: 0.4 } : { d }))
    : [{ d: data }];
  return { viewBox: `0 0 ${width} ${height}`, paths };
}

/**
 * Filmkompas brand icons, drawn on Font Awesome's 512 grid with the same solid weight.
 * Main shape in currentColor, a small accent (needle tip, star, hub, kernel) in orange.
 */
const BRAND = {
  compass: {
    viewBox: '0 0 512 512',
    paths: [
      {
        d: 'M256 16A240 240 0 1 1 256 496A240 240 0 1 1 256 16ZM256 56A200 200 0 1 0 256 456A200 200 0 1 0 256 56Z',
      },
      { d: 'M213.4 226.2L236.3 242.2A24 24 0 0 0 275.7 269.8L298.6 285.8L159.6 393.6Z' },
      {
        d: 'M352.4 118.4L298.6 285.8L275.7 269.8A24 24 0 0 0 236.3 242.2L213.4 226.2Z',
        accent: true,
      },
    ],
  },
  spotlight: {
    viewBox: '0 0 512 512',
    paths: [
      {
        d: 'M208 16H304A32 32 0 0 1 336 48V104H176V48A32 32 0 0 1 208 16ZM152 120H360A24 24 0 0 1 360 168H152A24 24 0 0 1 152 120Z',
      },
      { d: 'M168 184H344L480 432A224 56 0 0 1 32 432Z', opacity: 0.4 },
      {
        d: 'M256 300L277.2 354.9L335.9 358L290.2 395.1L305.4 452L256 420L206.6 452L221.8 395.1L176.1 358L234.8 354.9Z',
        accent: true,
      },
    ],
  },
  reel: {
    viewBox: '0 0 512 512',
    paths: [
      {
        d: 'M232 16A216 216 0 1 1 232 448A216 216 0 1 1 232 16ZM232 56A52 52 0 1 0 232 160A52 52 0 1 0 232 56ZM349.9 141.7A52 52 0 1 0 349.9 245.7A52 52 0 1 0 349.9 141.7ZM304.9 280.3A52 52 0 1 0 304.9 384.3A52 52 0 1 0 304.9 280.3ZM159.1 280.3A52 52 0 1 0 159.1 384.3A52 52 0 1 0 159.1 280.3ZM114.1 141.7A52 52 0 1 0 114.1 245.7A52 52 0 1 0 114.1 141.7ZM232 192A40 40 0 1 0 232 272A40 40 0 1 0 232 192Z',
      },
      { d: 'M232 416H464A32 32 0 0 1 496 448V496H232Z' },
      { d: 'M232 208A24 24 0 1 1 232 256A24 24 0 1 1 232 208Z', accent: true },
    ],
  },
  ticket: {
    viewBox: '0 0 512 512',
    paths: [
      {
        d: 'M48 112H464A32 32 0 0 1 496 144V208A48 48 0 0 0 496 304V368A32 32 0 0 1 464 400H48A32 32 0 0 1 16 368V304A48 48 0 0 0 16 208V144A32 32 0 0 1 48 112ZM344 144V176H360V144ZM344 192V224H360V192ZM344 240V272H360V240ZM344 288V320H360V288ZM344 336V368H360V336Z',
      },
      {
        d: 'M184 170L206.3 227.3L267.7 230.8L220.1 269.7L235.7 329.2L184 296L132.3 329.2L147.9 269.7L100.3 230.8L161.7 227.3Z',
        accent: true,
      },
    ],
  },
  popcorn: {
    viewBox: '0 0 512 512',
    paths: [
      {
        d: 'M72 224H440A16 16 0 0 1 456 240V256A16 16 0 0 1 440 272H432L389.1 476A24 24 0 0 1 365.6 496H146.4A24 24 0 0 1 122.9 476L80 272H72A16 16 0 0 1 56 256V240A16 16 0 0 1 72 224ZM187 296L199.6 472L223.6 472L211 296ZM301 296L288.4 472L312.4 472L325 296Z',
      },
      {
        d: 'M136 112A48 48 0 1 1 136 208A48 48 0 1 1 136 112ZM208 64A64 64 0 1 1 208 192A64 64 0 1 1 208 64ZM304 64A64 64 0 1 1 304 192A64 64 0 1 1 304 64ZM376 112A48 48 0 1 1 376 208A48 48 0 1 1 376 112ZM256 128A40 40 0 1 1 256 208A40 40 0 1 1 256 128ZM256 20A52 52 0 1 1 256 124A52 52 0 1 1 256 20Z',
      },
      { d: 'M424 20A36 36 0 1 1 424 92A36 36 0 1 1 424 20Z', accent: true },
    ],
  },
} satisfies Record<string, Glyph>;

const GLYPHS: Record<IconName, Glyph> = {
  'chevron-left': fa(faChevronLeft),
  'chevron-right': fa(faChevronRight),
  'arrow-left': fa(faArrowLeft),
  'arrow-right': fa(faArrowRight),
  close: fa(faXmark),
  search: fa(faMagnifyingGlass),
  external: fa(faArrowUpRightFromSquare),
  home: fa(faHouse),
  heart: fa(faHeart),
  'heart-outline': fa(faHeartOutline),
  star: fa(faStar),
  'star-outline': fa(faStarOutline),
  check: fa(faCheck),
  play: fa(faPlay),
  calendar: fa(faCalendarDays),
  filter: fa(faFilter),
  // Theme icons: plain Font Awesome shapes, chosen to read at a glance.
  'theme-movies': fa(faClapperboard),
  'theme-series': fa(faTv),
  'theme-scifi': fa(faUserAstronaut),
  'theme-lowlands': fa(faBicycle), // the fiets: Belgian and Dutch without a flag
  'theme-animation': fa(faWandMagicSparkles),
  'theme-crime': fa(faFingerprint),
  'theme-comedy': fa(faFaceGrinSquintTears),
  'theme-horror': fa(faSkull),
  'theme-romance': fa(faChampagneGlasses),
  'theme-documentary': fa(faVideo),
  'theme-war': fa(faJetFighter),
  'theme-fantasy': fa(faHatWizard),
  compass: BRAND.compass,
  spotlight: BRAND.spotlight,
  reel: BRAND.reel,
  ticket: BRAND.ticket,
  popcorn: BRAND.popcorn,
};

/**
 * Solid icons: Font Awesome Free plus our own Filmkompas brand icons, in currentColor.
 * Icons are square boxes (`size`, default 1.1em); non-square glyphs are centred in them,
 * so they always sit in the middle of a button.
 *
 * Brand icons have a small accent in compass orange. Override it with the CSS variable
 * `--icon-accent`, or set `mono` to paint everything in currentColor (e.g. on an orange button).
 */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[style.--size]': 'size()', '[class.mono]': 'mono()' },
  template: `
    <svg [attr.viewBox]="glyph().viewBox" focusable="false">
      @for (p of glyph().paths; track $index) {
        <path [attr.d]="p.d" [class.accent]="p.accent" [attr.opacity]="p.opacity ?? null" />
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
    .accent {
      fill: var(--icon-accent, var(--orange));
    }
    :host(.mono) .accent {
      fill: currentColor;
    }
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input('1.1em');
  /** Paint the brand accent in currentColor too. */
  readonly mono = input(false);

  protected readonly glyph = computed(() => GLYPHS[this.name()]);
}
