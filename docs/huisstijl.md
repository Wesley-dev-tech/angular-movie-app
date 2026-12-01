# Filmkompas — huisstijl

> **Filmkompas** · jouw kompas voor film & series

Filmkompas wijst je de weg naar je volgende film of serie. De stijl is warm, vriendelijk
en zelfzeker: een nachtblauwe "kaart" met één oranje naald die de richting aangeeft.

## Logo

Een kompas met een naald die naar het noordoosten wijst (35°): vooruitkijkend.
De noordpunt is **kompasoranje**, de zuidpunt **mist**.

| Gebruik       | Bestand / component                                          |
| ------------- | ------------------------------------------------------------ |
| In de app     | `<app-logo [size]="34" />` (`src/app/brand/logo.ts`)         |
| Laadindicator | `<app-logo [spinning]="true" />`: de naald zoekt het noorden |
| Favicon       | `public/favicon.svg`                                         |

**Woordmerk:** `Film` in wit + `kompas` in oranje, Plus Jakarta Sans ExtraBold (800),
letterafstand −0,035em.

Niet doen: het logo vervormen, de naald recht naar boven zetten, andere kleuren dan hieronder.

## Kleuren

Palet van coolors.co: [606c38-283618-fefae0-dda15e-bc6c25](https://coolors.co/palette/606c38-283618-fefae0-dda15e-bc6c25).
Er komt geen kleur buiten dit palet in de app (alleen transparantie en donkere tinten van de achtergrond).

| Naam     | Hex       | Rol                                                       |
| -------- | --------- | --------------------------------------------------------- |
| Bosgroen | `#283618` | achtergrond                                               |
| Olijf    | `#606C38` | vlakken (met bosgroen gemengd), score goed                |
| Room     | `#FEFAE0` | tekst, iconen, lijnen, liquid glass                       |
| Karamel  | `#DDA15E` | kleine accenttekst (contrast), sterren, score gemengd     |
| Koper    | `#BC6C25` | accent: actieve staat, vullingen, iconen, grote merktekst |

Liquid glass: in rust heeft een knop **geen vulling**, alleen een haarlijn. De lichte glaslaag
(`--glass-bg`, voor grote kaders `--glass-panel`) verschijnt pas bij hover, selectie of de
actieve pagina. Posters hebben in rust geen schaduw; die komt pas met de lift bij hover.

Alle kleuren staan als CSS-variabelen in `src/styles.css` (`--midnight`, `--orange`, …).

## Typografie

- **Plus Jakarta Sans** (400–800) voor alles: rond, vriendelijk, goed leesbaar.
- Titels: 800, strakke letterafstand (−0,03 tot −0,045em).
- Tekst: 400–500, regelhoogte 1,5–1,75.

## Vormen en details

- Ronde hoeken: kaarten `22px`, kleine elementen `14px`, knoppen en chips volledig rond.
- Zachte oranje gloed bij hover en focus (`--glow`).
- Achtergrond: een vaag raster (de "kaart") met een oranje en een blauwe lichtvlek.
- Iconen: altijd `<app-icon>` (zie hieronder), nooit teksttekens zoals ‹ › ✕ of emoji:
  die zitten nooit mooi gecentreerd en zien er op elk toestel anders uit.

## Iconen

Eén component voor alle iconen: `<app-icon name="heart" size="20px" />`
(`src/app/brand/icon.ts`). Iconen nemen de tekstkleur over (`currentColor`) en zijn
decoratief (`aria-hidden`): zet de betekenis in de tekst of in een `aria-label` op de knop.

**Eén bron, één stijl, één kleur**

- **Phosphor Icons** (`@phosphor-icons/core` 2.1.1, MIT), gewicht **duotone**: een dunne lijn
  met een zachte vulling van 20%. Alleen de gebruikte iconen staan in
  `src/app/brand/phosphor.ts` (gegenereerd uit het pakket).
- **Iconen op knoppen** (pijlen, vinkje, sluiten, zoeken, filter, kalender, menu) gebruiken het
  gewicht **bold**: steviger en goed leesbaar waar je klikt. Duotone blijft voor de grotere
  type- en thema-iconen in hun tegel.
- Een "aan"-staat (bewaard hart, gegeven ster) gebruikt het gewicht **fill** van hetzelfde
  icoon: dezelfde vorm, ingevuld.
- Lage Landen is zelf getekend in dezelfde stijl (256-raster, lijnen van 16, ronde hoeken).
- Alle iconen hebben dezelfde kleur: room (`--icon-color`) op dezelfde neutrale tegel
  (`--icon-tile-bg`, `--icon-tile-border`). Alleen een geselecteerde of gehoverde optie
  kleurt koper. Geen kleur per thema.

**Maten**

| Maat                | Waar                                               |
| ------------------- | -------------------------------------------------- |
| `1.1em` (standaard) | in een tekstregel of knop met tekst                |
| `18–20px`           | ronde icoonknoppen (pijlen, sluiten)               |
| `22–28px`           | themategels, lege toestanden                       |
| `48px+`             | grote illustratieve plekken (bv. "niets gevonden") |

`<app-icon>` zet elk icoon in een vierkant vak, zodat het altijd netjes in het midden van een
knop staat.

**Namen**

| Naam                             | Bron (Phosphor)                     | Gebruik                      |
| -------------------------------- | ----------------------------------- | ---------------------------- |
| `chevron-left` / `chevron-right` | `caret-left` / `caret-right` (bold) | scrollen in rijen, carrousel |
| `arrow-left` / `arrow-right`     | `arrow-left` / `arrow-right`        | terug, "meer info"           |
| `arrow-up`                       | `arrow-up`                          | naar boven                   |
| `close`                          | `x`                                 | sluiten, wissen              |
| `search`                         | `magnifying-glass`                  | zoeken                       |
| `external`                       | `arrow-square-out`                  | externe link (IMDb, …)       |
| `home`                           | `house`                             | startpagina                  |
| `heart` / `heart-outline`        | `heart` fill / bold                 | favoriet aan / uit           |
| `star` / `star-outline`          | `star` fill / bold                  | score, beoordeling           |
| `check`                          | `check`                             | bevestiging, gekozen         |
| `play`                           | `play`                              | trailer, afspelen            |
| `calendar`                       | `calendar-blank`                    | jaar, releasedatum           |
| `filter`                         | `funnel`                            | filters                      |
| `ph-…`                           | duotone, zelfde naam                | types, thema's, meldingen    |
| `lowlands`                       | eigen tekening in de Phosphor-stijl | thema Lage Landen            |

Een nieuw icoon nodig? Kies het op phosphoricons.com (duotone) en voeg het toe aan de lijst
in het generatiescript, zodat `phosphor.ts` opnieuw wordt opgebouwd uit
`@phosphor-icons/core`. Teken geen eigen iconen in een andere stijl.

## Toon

Je, kort, behulpzaam, met een knipoog naar het kompas: _"Welke kant op vanavond?"_
