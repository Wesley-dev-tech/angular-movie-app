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

| Naam         | Hex       | Rol                                         |
| ------------ | --------- | ------------------------------------------- |
| Middernacht  | `#0B1530` | basis, achtergrond, kaart                   |
| Diepe nacht  | `#070E22` | onderste laag van de achtergrond            |
| Kompasoranje | `#FF7A1A` | accent, actieve staat, primaire knop, naald |
| Zon          | `#FFD166` | tweede accent, verloop met oranje, sterren  |
| Mist         | `#E8ECF7` | tekst, lijnen, zuidnaald                    |

Verloop (`--gradient`): oranje `#FF7A1A` → `#FFA23D` → zon `#FFD166`, 120°.
Status: goed `#3DDC84`, gemengd = zon, slecht `#FF6B6B` (alleen voor Metascore).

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
(`src/app/brand/icon.ts`). Iconen zijn gevuld (solid), nemen de tekstkleur over
(`currentColor`) en zijn decoratief (`aria-hidden`): zet de betekenis in de tekst of in een
`aria-label` op de knop.

**Twee bronnen, één stijl**

- **Font Awesome Free** (v7) voor de gewone UI- en thema-iconen. We gebruiken alleen de
  SVG-data uit `@fortawesome/free-solid-svg-icons` en `@fortawesome/free-regular-svg-icons`
  (geen webfont, geen CSS, geen `angular-fontawesome`). Alleen de iconen die `icon.ts`
  importeert, komen in de bundel.
  Licentie: iconen **CC BY 4.0**, code **MIT**. Bronvermelding: _Icons by Font Awesome
  (fontawesome.com), CC BY 4.0_. De licentie zit ook in de SVG-pakketten zelf.
- **Eigen Filmkompas-iconen** voor wat eigen is aan het merk: kompas, spotlight, filmrol,
  ticket en popcorn. Ze volgen het raster van
  Font Awesome: 512×512, gevulde vormen, ronde hoeken, hetzelfde visuele gewicht. Zo
  staan ze naast elkaar zonder dat je het verschil ziet.

**Maten**

| Maat                | Waar                                               |
| ------------------- | -------------------------------------------------- |
| `1.1em` (standaard) | in een tekstregel of knop met tekst                |
| `18–20px`           | ronde icoonknoppen (pijlen, sluiten)               |
| `22–28px`           | themategels, lege toestanden                       |
| `48px+`             | grote illustratieve plekken (bv. "niets gevonden") |

Font Awesome-iconen zijn niet allemaal vierkant; `<app-icon>` centreert ze in een vierkant
vak, zodat ze altijd netjes in het midden van een knop staan.

**Accentkleur**

Eigen iconen mogen tweekleurig zijn: de vorm in `currentColor`, één klein detail in
**kompasoranje** (de noordpunt van de naald, de ster op het ticket, de as van de filmrol, een
wegspringende popcornkorrel). Regels:

- Het accent is altijd klein: het icoon moet ook zonder accent herkenbaar blijven.
- Op een oranje achtergrond (primaire knop, actieve chip) gebruik je `[mono]="true"`: dan is
  alles `currentColor`. Een andere accentkleur kan via de CSS-variabele `--icon-accent`.
- Font Awesome-iconen zijn altijd éénkleurig.
- De spotlight gebruikt daarnaast 40% dekking voor de lichtbundel (zoals FA Duotone).

**Namen**

| Naam                             | Bron                                                        | Gebruik                      |
| -------------------------------- | ----------------------------------------------------------- | ---------------------------- |
| `chevron-left` / `chevron-right` | FA `chevron-left` / `chevron-right`                         | scrollen in rijen, carrousel |
| `arrow-left` / `arrow-right`     | FA `arrow-left` / `arrow-right`                             | terug, "meer info"           |
| `close`                          | FA `xmark`                                                  | sluiten, wissen              |
| `search`                         | FA `magnifying-glass`                                       | zoeken                       |
| `external`                       | FA `arrow-up-right-from-square`                             | externe link (IMDb, …)       |
| `home`                           | FA `house`                                                  | startpagina                  |
| `heart` / `heart-outline`        | FA `heart` solid / regular                                  | favoriet aan / uit           |
| `star` / `star-outline`          | FA `star` solid / regular                                   | score, beoordeling           |
| `check`                          | FA `check`                                                  | bevestiging, gekozen         |
| `play`                           | FA `play`                                                   | trailer, afspelen            |
| `calendar`                       | FA `calendar-days`                                          | jaar, releasedatum           |
| `filter`                         | FA `filter`                                                 | filters                      |
| `theme-movies`                   | FA `clapperboard`                                           | Iconische films              |
| `theme-series`                   | FA `tv`                                                     | Bingeseries                  |
| `theme-scifi`                    | FA `user-astronaut`                                         | Sciencefiction               |
| `theme-lowlands`                 | FA `bicycle` (de fiets)                                     | Lage Landen (geen vlaggen)   |
| `theme-animation`                | FA `wand-magic-sparkles`                                    | Animatie                     |
| `theme-crime`                    | FA `fingerprint`                                            | Misdaad                      |
| `theme-comedy`                   | FA `face-grin-squint-tears`                                 | Komedie                      |
| `theme-horror`                   | FA `skull`                                                  | Horror                       |
| `theme-romance`                  | FA `champagne-glasses`                                      | Romantiek                    |
| `theme-documentary`              | FA `video`                                                  | Docu's                       |
| `theme-war`                      | FA `jet-fighter`                                            | Oorlog                       |
| `theme-fantasy`                  | FA `hat-wizard`                                             | Fantasy                      |
| `compass`                        | eigen: kompas (naald 35°, oranje noordpunt, zoals het logo) | merk, "ontdek", richting     |
| `spotlight`                      | eigen: spot met lichtbundel en oranje ster                  | "In de kijker"               |
| `reel`                           | eigen: filmrol met oranje as                                | films                        |
| `ticket`                         | eigen: bioscoopticket met perforatie en oranje ster         | bioscoop, aanraders          |
| `popcorn`                        | eigen: gestreepte popcornbak, oranje korrel springt eruit   | filmavond, lege toestanden   |

Een nieuw icoon nodig? Kies eerst een passend icoon uit Font Awesome Free (solid), importeer
het bij naam in `icon.ts` en voeg een naam toe aan `IconName`. Alleen voor wat echt
Filmkompas is, teken je een eigen icoon op het 512-raster.

## Toon

Je, kort, behulpzaam, met een knipoog naar het kompas: _"Welke kant op vanavond?"_
