# Filmkompas — huisstijl

> **Filmkompas** · jouw kompas voor film & series

Filmkompas wijst je de weg naar je volgende film of serie. De stijl is warm, vriendelijk
en zelfzeker: een nachtblauwe "kaart" met één oranje naald die de richting aangeeft.

## Logo

Een kompas met een naald die naar het noordoosten wijst (35°): vooruitkijkend.
De noordpunt is **kompasoranje**, de zuidpunt **mist**.

| Gebruik | Bestand / component |
| --- | --- |
| In de app | `<app-logo [size]="34" />` (`src/app/brand/logo.ts`) |
| Laadindicator | `<app-logo [spinning]="true" />`: de naald zoekt het noorden |
| Favicon | `public/favicon.svg` |

**Woordmerk:** `Film` in wit + `kompas` in oranje, Plus Jakarta Sans ExtraBold (800),
letterafstand −0,035em.

Niet doen: het logo vervormen, de naald recht naar boven zetten, andere kleuren dan hieronder.

## Kleuren

| Naam | Hex | Rol |
| --- | --- | --- |
| Middernacht | `#0B1530` | basis, achtergrond, kaart |
| Diepe nacht | `#070E22` | onderste laag van de achtergrond |
| Kompasoranje | `#FF7A1A` | accent, actieve staat, primaire knop, naald |
| Zon | `#FFD166` | tweede accent, verloop met oranje, sterren |
| Mist | `#E8ECF7` | tekst, lijnen, zuidnaald |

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
- Iconen: lijniconen op een raster van 24×24 met een lijndikte van 2 (`src/app/brand/icon.ts`),
  nooit teksttekens zoals ‹ › ✕, die zitten nooit mooi gecentreerd.

## Toon

Je, kort, behulpzaam, met een knipoog naar het kompas: *"Welke kant op vanavond?"*
