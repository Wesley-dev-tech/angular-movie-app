# Filmkompas - house style

> **Filmkompas** · your compass for films & series

Filmkompas shows you the way to your next film or series. The style is warm, friendly
and confident: a night-blue "map" with a single orange needle that points the way.

## Logo

A compass with a needle pointing north-east (35°): looking ahead.
The north tip is **compass orange**, the south tip **mist**.

| Use               | File / component                                         |
| ----------------- | -------------------------------------------------------- |
| In the app        | `<app-logo [size]="34" />` (`src/app/brand/logo.ts`)     |
| Loading indicator | `<app-logo [spinning]="true" />`: the needle seeks north |
| Favicon           | `public/favicon.svg`                                     |

**Wordmark:** `Film` in white + `kompas` in orange, Plus Jakarta Sans ExtraBold (800),
letter-spacing -0.035em.

Don't: distort the logo, point the needle straight up, use colours other than the ones below.

## Colours

Palette from coolors.co: [606c38-283618-fefae0-dda15e-bc6c25](https://coolors.co/palette/606c38-283618-fefae0-dda15e-bc6c25).
No colour outside this palette is used in the app (only transparency and dark tints of the background).

| Name         | Hex       | Role                                                 |
| ------------ | --------- | ---------------------------------------------------- |
| Forest green | `#283618` | background                                           |
| Olive        | `#606C38` | surfaces (mixed with forest green), good score       |
| Cream        | `#FEFAE0` | text, icons, lines, liquid glass                     |
| Caramel      | `#DDA15E` | small accent text (contrast), stars, mixed score     |
| Copper       | `#BC6C25` | accent: active state, fills, icons, large brand text |

Liquid glass: at rest a button has **no fill**, only a hairline. The light glass layer
(`--glass-bg`, for large panels `--glass-panel`) only appears on hover, on selection or for the
active page. Posters have no shadow at rest; it only comes with the lift on hover.
Large frames light up the same way, in the softer glass (`--glass-panel`): the spotlight
(In de kijker), the search bar, the score strip and the details on the detail page, the star bar
under a poster and the empty states and messages (Nog geen favorieten, Geen titels gevonden, ...).
A new frame only needs the attribute `data-glass` (or `data-glass="lift"` if it should also lift);
the rules are in `src/styles.css`. The big poster on the detail page is the same card as in the
rows, but poster only (`<app-movie-card [link]="false" [info]="false">`, without chip, band and
heart): same shape, same highlight, same shadow (only while it is lifted).

Touch screens: what a mouse gets on hover, a finger gets for as long as it touches the screen,
also while scrolling and on a long press; the highlight follows the finger and stays for a moment
after you let go. The element under the finger then carries `data-touch`
(`src/app/brand/touch-highlight.ts`); every hover rule therefore has a twin with `[data-touch]`
right below it. If you write a new hover rule, add that twin. On a touch screen a long press does
nothing but show that highlight: selecting text and the phone's own menus are switched off
(`src/styles.css`), except in the search field while you type. In the header menu you slide the
glass from button to button with a finger (`src/app/brand/nav-glass.ts`).

All colours are CSS variables in `src/styles.css` (`--midnight`, `--orange`, ...).

Shadows are subtle and soft and always follow the rounded shape of what casts them. There are
five, as variables in `src/styles.css`: `--shadow-soft` (under glass buttons and frames),
`--shadow` (under floating panels), `--lift-shadow` (under a poster, tile or frame that lifts),
`--shadow-icon` (under what has no box: a star, the logo, a dot, a text link) and
`--shadow-tight` (under a glass item inside an outlined pill, such as the header menu and the
sort and filter switches). Whatever lights up on hover or under a finger also gets its shadow.
They are small on purpose: under a poster in a scrolling row there is only about 22px of room,
and a shadow that reaches further is cut off there in a straight, hard line. For the same reason
an item inside a pill gets the tight one: it stays within the pill's padding, so the pill's
outline, a real 1px border, stays sharp.

## Typography

- **Plus Jakarta Sans** (400-800) for everything: round, friendly, easy to read.
- Titles: 800, tight letter-spacing (-0.03 to -0.045em).
- Text: 400-500, line height 1.5-1.75.

## Shapes and details

- Rounded corners: cards `22px`, small elements `14px`, buttons and chips fully round.
- Soft orange glow on hover and focus (`--glow`).
- Background: a faint grid (the "map") with one orange and one blue patch of light.
- Icons: always `<app-icon>` (see below), never text characters such as ‹ › ✕ or emoji:
  they never sit nicely centred and look different on every device.

## Icons

One component for all icons: `<app-icon name="heart" size="20px" />`
(`src/app/brand/icon.ts`). Icons take the text colour (`currentColor`) and are
decorative (`aria-hidden`): put the meaning in the text or in an `aria-label` on the button.

**One source, one style, one colour**

- **Phosphor Icons** (`@phosphor-icons/core` 2.1.1, MIT), weight **duotone**: a thin line
  with a soft 20% fill. Only the icons that are used are in
  `src/app/brand/phosphor.ts` (generated from the package).
- **Icons on buttons** (arrows, check, close, search, filter, calendar, menu) use the
  weight **bold**: sturdier and easy to read where you click. Duotone stays for the larger
  type and theme icons in their tile.
- An "on" state (saved heart, given star) uses the weight **fill** of the same
  icon: the same shape, filled in.
- The Low Countries icon is drawn by hand in the same style (256 grid, 16 strokes, rounded corners).
- All icons have the same colour: cream (`--icon-color`) on the same neutral tile
  (`--icon-tile-bg`, `--icon-tile-border`). Only a selected or hovered option
  turns copper. No colour per theme.

**Sizes**

| Size              | Where                                           |
| ----------------- | ----------------------------------------------- |
| `1.1em` (default) | in a line of text or a button with text         |
| `18-20px`         | round icon buttons (arrows, close)              |
| `22-28px`         | theme tiles, empty states                       |
| `48px+`           | large illustrative spots (e.g. "nothing found") |

`<app-icon>` puts every icon in a square box, so it always sits neatly in the middle of a
button.

**Names**

| Name                             | Source (Phosphor)                   | Use                         |
| -------------------------------- | ----------------------------------- | --------------------------- |
| `chevron-left` / `chevron-right` | `caret-left` / `caret-right` (bold) | scrolling in rows, carousel |
| `arrow-left` / `arrow-right`     | `arrow-left` / `arrow-right`        | back, "more info"           |
| `arrow-up`                       | `arrow-up`                          | to top                      |
| `close`                          | `x`                                 | close, clear                |
| `search`                         | `magnifying-glass`                  | search                      |
| `external`                       | `arrow-square-out`                  | external link (IMDb, ...)   |
| `home`                           | `house`                             | home page                   |
| `heart` / `heart-outline`        | `heart` fill / bold                 | favourite on / off          |
| `star` / `star-outline`          | `star` fill / bold                  | score, rating               |
| `check`                          | `check`                             | confirmation, chosen        |
| `play`                           | `play`                              | trailer, play               |
| `calendar`                       | `calendar-blank`                    | year, release date          |
| `filter`                         | `funnel`                            | filters                     |
| `ph-...`                         | duotone, same name                  | types, themes, messages     |
| `lowlands`                       | own drawing in the Phosphor style   | the Low Countries theme     |

Need a new icon? Pick it on phosphoricons.com (duotone) and add it to the list
in the generation script, so that `phosphor.ts` is rebuilt from
`@phosphor-icons/core`. Don't draw your own icons in a different style.

## Tone

Informal (the Dutch "je"), short, helpful, with a wink to the compass:
_"Welke kant op vanavond?"_ (Which way tonight?)
