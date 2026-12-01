import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { Icon } from '../brand/icon';

/** 1987 -> 1980. */
function decadeOf(year: number): number {
  return Math.floor(year / 10) * 10;
}

interface YearCell {
  readonly year: number;
  readonly value: string;
  readonly enabled: boolean;
  readonly selected: boolean;
  readonly now: boolean;
}

let nextId = 0;

/**
 * Year filter for the search bar: a trigger ("Alle jaren" or the chosen year) and a small
 * panel to pick from. Instead of one long list of a hundred years, you pick a decade
 * (chips or the ‹ › buttons) and then a year from a 5×2 grid.
 *
 * Keyboard: arrows move through the years (and on into the next or previous decade),
 * PageUp/PageDown change the decade, Home/End jump to the decade's first/last year,
 * Enter/Space pick, Escape closes. All state lives in signals.
 */
@Component({
  selector: 'app-year-menu',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(focusout)': 'onFocusOut($event)',
    '(keydown.escape)': 'onEscape($event)',
  },
  template: `
    <button
      #trigger
      type="button"
      class="trigger"
      [class.is-set]="selected() !== null"
      aria-haspopup="dialog"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="open() ? panelId : null"
      [attr.aria-label]="'Jaar kiezen, gekozen: ' + label()"
      (click)="toggle()"
      (keydown)="onTriggerKey($event)"
    >
      <app-icon class="lead" name="calendar" size="18px" />
      <!-- The hidden "Alle jaren" keeps the width steady when a year is shown. -->
      <span class="label">
        <span class="sizer" aria-hidden="true">Alle jaren</span>
        <span class="text">{{ label() }}</span>
      </span>
      <app-icon class="chevron" name="chevron-right" size="16px" />
    </button>

    @if (open()) {
      <div
        class="panel"
        [id]="panelId"
        role="dialog"
        aria-label="Jaar kiezen"
        tabindex="-1"
        (keydown)="onPanelKey($event)"
      >
        <button
          #allButton
          type="button"
          class="option"
          [attr.aria-pressed]="selected() === null"
          (click)="pick('')"
        >
          <span>Alle jaren</span>
          @if (selected() === null) {
            <app-icon class="check" name="check" size="15px" />
          }
        </button>

        <hr />

        <p class="heading" [id]="panelId + '-decades'">Decennium</p>
        <div #strip class="strip" role="group" [attr.aria-labelledby]="panelId + '-decades'">
          @for (d of decades(); track d; let i = $index) {
            <button
              #chip
              type="button"
              class="chip"
              [attr.data-decade]="d"
              [attr.aria-current]="d === decade() ? 'true' : null"
              [class.has-selection]="d === selectedDecade()"
              [tabindex]="d === decade() ? 0 : -1"
              [attr.aria-label]="d + ' tot ' + (d + 9)"
              (click)="showDecade(d)"
              (keydown)="onChipKey($event, i)"
            >
              {{ d }}s
            </button>
          }
        </div>

        <div class="nav">
          <button
            type="button"
            class="nav-btn"
            aria-label="Vorig decennium"
            [attr.aria-disabled]="canPrev() ? null : 'true'"
            (click)="stepDecade(-1)"
          >
            <app-icon name="chevron-left" size="14px" />
          </button>
          <p class="nav-title" aria-live="polite">{{ decade() }} – {{ decade() + 9 }}</p>
          <button
            type="button"
            class="nav-btn"
            aria-label="Volgend decennium"
            [attr.aria-disabled]="canNext() ? null : 'true'"
            (click)="stepDecade(1)"
          >
            <app-icon name="chevron-right" size="14px" />
          </button>
        </div>

        <div
          class="years"
          role="group"
          [attr.aria-label]="'Jaren ' + decade() + ' tot ' + (decade() + 9)"
        >
          @for (cell of cells(); track cell.year) {
            <button
              #yearButton
              type="button"
              class="year"
              [attr.data-year]="cell.year"
              [class.is-now]="cell.now"
              [disabled]="!cell.enabled"
              [attr.aria-pressed]="cell.selected"
              [tabindex]="cell.year === activeYear() ? 0 : -1"
              (focus)="focusedYear.set(cell.year)"
              (click)="pick(cell.value)"
              (keydown)="onYearKey($event, cell.year)"
            >
              {{ cell.year }}
              @if (cell.now) {
                <span class="visually-hidden"> (dit jaar)</span>
              }
            </button>
          }
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: flex;
      flex: 1 1 auto;
      align-self: stretch;
      min-width: 0;
    }

    /* ── trigger: fills the .field-select slot, which draws the background ── */
    .trigger {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      width: 100%;
      min-height: var(--bar-h, 60px);
      padding: 0 1.1rem;
      border: 0;
      border-radius: inherit;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 0.95rem;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
    }

    .trigger:focus-visible {
      outline: none; /* the panel ring and the slot tint show focus */
    }

    .trigger.is-set {
      color: var(--text);
    }

    .trigger.is-set .lead {
      color: var(--accent);
    }

    .label {
      display: grid;
      flex: 1;
      min-width: 0;
    }

    .label > span {
      grid-area: 1 / 1;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      font-variant-numeric: tabular-nums;
    }

    .sizer {
      visibility: hidden;
    }

    .chevron {
      rotate: 90deg;
      color: var(--text-dim);
      transition:
        rotate 0.2s,
        color 0.2s;
    }

    .trigger:hover .chevron,
    :host(:focus-within) .chevron {
      color: var(--text);
    }

    .trigger[aria-expanded='true'] .chevron {
      rotate: -90deg;
      color: var(--text);
    }

    /* ── panel ── */
    .panel {
      position: absolute;
      top: calc(100% + 10px);
      right: 0;
      z-index: 60;
      display: grid;
      gap: 0.55rem;
      width: 340px;
      max-width: calc(100vw - 2 * var(--gutter));
      padding: 0.75rem;
      border: 1px solid var(--border-strong);
      border-radius: 18px;
      background: var(--bg-solid);
      box-shadow:
        var(--shadow),
        0 18px 50px -22px rgb(255 122 26 / 0.4);
      color: var(--text);
      font-size: 0.92rem;
      font-weight: 500;
      text-align: left;
      transform-origin: top right;
      animation: year-menu-in 150ms ease-out both;
    }

    .panel:focus {
      outline: none;
    }

    hr {
      width: 100%;
      height: 1px;
      margin: 0;
      border: 0;
      background: var(--border);
    }

    .heading {
      margin: 0.1rem 0.4rem -0.15rem;
      color: var(--text-dim);
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    /* Shared option look: quiet until hovered, orange when chosen. */
    .option,
    .year {
      border: 1px solid transparent;
      border-radius: 12px;
      background: transparent;
      font: inherit;
      cursor: pointer;
      transition:
        background 0.15s,
        border-color 0.15s,
        color 0.15s;
    }

    .option:hover,
    .option:active,
    .year:hover:not(:disabled),
    .year:active:not(:disabled) {
      background: var(--bg-hover);
      color: var(--text);
    }

    .option:focus-visible,
    .year:focus-visible,
    .chip:focus-visible,
    .nav-btn:focus-visible {
      outline-offset: 1px;
    }

    .option[aria-pressed='true'],
    .year[aria-pressed='true'] {
      border-color: rgb(255 122 26 / 0.6);
      background: rgb(255 122 26 / 0.12);
      font-weight: 700;
    }

    .option {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      width: 100%;
      min-height: 44px;
      padding: 0 0.85rem;
      color: var(--text);
      font-weight: 600;
      text-align: left;
    }

    .check {
      color: var(--orange);
    }

    /* ── decade chips: one row, scrolls sideways, edges fade out ── */
    .strip {
      position: relative; /* offsetParent for the chips, see revealChip() */
      display: flex;
      gap: 0.35rem;
      margin-inline: -0.75rem;
      padding: 3px 0.75rem;
      overflow-x: auto;
      scrollbar-width: none;
      overscroll-behavior-x: contain;
      mask-image: linear-gradient(
        90deg,
        transparent,
        #000 0.75rem,
        #000 calc(100% - 0.75rem),
        transparent
      );
    }

    .strip::-webkit-scrollbar {
      display: none;
    }

    .chip {
      flex: none;
      min-height: 36px;
      padding: 0 0.75rem;
      border: 1px solid var(--border);
      border-radius: 999px;
      background: var(--bg-raised);
      color: var(--text-muted);
      font: inherit;
      font-size: 0.82rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      transition:
        background 0.15s,
        border-color 0.15s,
        color 0.15s;
    }

    .chip:hover {
      background: var(--bg-hover);
      color: var(--text);
    }

    .chip[aria-current='true'] {
      border-color: var(--border-strong);
      background: var(--bg-hover);
      color: var(--text);
    }

    /* The decade that holds the chosen year. */
    .chip.has-selection {
      border-color: rgb(255 122 26 / 0.6);
      color: var(--orange);
    }

    .chip.has-selection[aria-current='true'] {
      background: rgb(255 122 26 / 0.12);
    }

    /* ── ‹ 2020 – 2029 › ── */
    .nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      margin-top: 0.15rem;
    }

    .nav-title {
      margin: 0;
      font-size: 0.98rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.01em;
    }

    .nav-btn {
      display: grid;
      place-items: center;
      flex: none;
      width: 36px;
      height: 36px;
      padding: 0;
      border: 1px solid var(--border);
      border-radius: 50%;
      background: var(--bg-raised);
      color: var(--text-muted);
      cursor: pointer;
      transition:
        background 0.15s,
        color 0.15s,
        opacity 0.15s;
    }

    .nav-btn:hover:not([aria-disabled='true']) {
      background: var(--bg-hover);
      color: var(--text);
    }

    .nav-btn[aria-disabled='true'] {
      opacity: 0.35;
      cursor: default;
    }

    /* ── 5×2 year grid ── */
    .years {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 0.3rem;
    }

    .year {
      position: relative;
      min-height: 44px;
      padding: 0;
      color: var(--text-muted);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .year[aria-pressed='true'] {
      color: var(--orange);
    }

    .year:disabled {
      opacity: 0.28;
      cursor: default;
    }

    /* This year: a small sun-coloured dot under the number. */
    .year.is-now {
      color: var(--text);
    }

    .year.is-now::after {
      content: '';
      position: absolute;
      bottom: 6px;
      left: 50%;
      width: 4px;
      height: 4px;
      margin-left: -2px;
      border-radius: 50%;
      background: var(--sun);
    }

    .year.is-now[aria-pressed='true'] {
      color: var(--orange);
    }

    @keyframes year-menu-in {
      from {
        opacity: 0;
        transform: translateY(-6px) scale(0.98);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .panel {
        animation: none;
      }
    }

    /* Same insets as the bar's other fields. */
    @media (max-width: 760px) {
      .trigger {
        gap: 0.55rem;
        padding-inline: 0.95rem 0.9rem;
      }
    }

    /* Phones: the year slot is the right half of a two-column row, so the panel takes
       the full content width, anchored on the right. */
    @media (max-width: 640px) {
      .trigger {
        min-height: 48px;
        gap: 0.5rem;
        padding-inline: 0.85rem 0.8rem;
        font-size: 0.9rem;
      }
      .panel {
        width: calc(100vw - 2 * var(--gutter));
      }
    }
  `,
})
export class YearMenu {
  /** '' (all years) or 'YYYY'. */
  readonly value = input.required<string>();
  /** Oldest year you can pick. */
  readonly firstYear = input(1920);
  /** '' or 'YYYY'. */
  readonly changed = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly allButton = viewChild<ElementRef<HTMLButtonElement>>('allButton');
  private readonly strip = viewChild<ElementRef<HTMLElement>>('strip');
  private readonly chips = viewChildren<ElementRef<HTMLButtonElement>>('chip');
  private readonly yearButtons = viewChildren<ElementRef<HTMLButtonElement>>('yearButton');

  protected readonly panelId = `year-menu-${nextId++}`;
  protected readonly thisYear = new Date().getFullYear();
  protected readonly open = signal(false);

  /** The chosen year as a number, or null for "Alle jaren". */
  protected readonly selected = computed(() => {
    const value = this.value();
    return /^\d{4}$/.test(value) ? Number(value) : null;
  });
  protected readonly label = computed(() => {
    const year = this.selected();
    return year === null ? 'Alle jaren' : String(year);
  });

  private readonly minYear = computed(() => Math.min(this.firstYear(), this.thisYear));
  private readonly minDecade = computed(() => decadeOf(this.minYear()));
  private readonly maxDecade = decadeOf(this.thisYear);

  /** Oldest first, so the chips read the same way as ‹ › and the year grid. */
  protected readonly decades = computed(() => {
    const list: number[] = [];
    for (let d = this.minDecade(); d <= this.maxDecade; d += 10) list.push(d);
    return list;
  });

  protected readonly selectedDecade = computed(() => {
    const year = this.selected();
    return year === null ? null : decadeOf(year);
  });

  /** What opening the panel starts from: the chosen year, or nothing for "Alle jaren". */
  private readonly start = computed(() => ({
    open: this.open(),
    year: this.selected(),
    min: this.minDecade(),
  }));

  /** The decade on screen. Resets to the chosen year's decade (or this one) on every open. */
  protected readonly decade = linkedSignal({
    source: this.start,
    computation: ({ year, min }) =>
      Math.min(Math.max(decadeOf(year ?? this.thisYear), min), this.maxDecade),
  });

  /** The year that last had focus in the grid (roving tabindex), reset on every open. */
  protected readonly focusedYear = linkedSignal<{ year: number | null }, number | null>({
    source: this.start,
    computation: ({ year }) => year,
  });

  protected readonly canPrev = computed(() => this.decade() > this.minDecade());
  protected readonly canNext = computed(() => this.decade() < this.maxDecade);

  protected readonly cells = computed<YearCell[]>(() => {
    const d = this.decade();
    const min = this.minYear();
    const selected = this.selected();
    return Array.from({ length: 10 }, (_, i) => {
      const year = d + i;
      return {
        year,
        value: String(year),
        enabled: year >= min && year <= this.thisYear,
        selected: year === selected,
        now: year === this.thisYear,
      };
    });
  });

  /**
   * The one grid button that Tab lands on: the focused (or chosen, or current) year,
   * moved to the same spot in the shown decade and kept within the allowed range.
   */
  protected readonly activeYear = computed(() => {
    const ref = this.focusedYear() ?? this.selected() ?? this.thisYear;
    return this.clampYear(this.decade() + (((ref % 10) + 10) % 10));
  });

  // ── open / close / pick ─────────────────────────────────────
  protected toggle(): void {
    if (this.open()) this.close(true);
    else this.openPanel();
  }

  private openPanel(): void {
    this.open.set(true);
    this.afterRender(() => {
      const year = this.selected();
      if (year !== null && year >= this.minYear() && year <= this.thisYear) {
        this.focusYear(year);
      } else {
        this.allButton()?.nativeElement.focus();
      }
      this.revealChip(false);
    });
  }

  private close(returnFocus: boolean): void {
    this.open.set(false);
    if (returnFocus) this.trigger().nativeElement.focus();
  }

  protected pick(value: string): void {
    const current = this.selected() === null ? '' : String(this.selected());
    if (value !== current) this.changed.emit(value);
    this.close(true);
  }

  // ── decades ─────────────────────────────────────────────────
  protected showDecade(d: number): void {
    this.decade.set(Math.min(Math.max(d, this.minDecade()), this.maxDecade));
    this.afterRender(() => this.revealChip(true));
  }

  protected stepDecade(step: -1 | 1): void {
    if (step < 0 ? this.canPrev() : this.canNext()) this.showDecade(this.decade() + step * 10);
  }

  // ── keyboard ────────────────────────────────────────────────
  protected onTriggerKey(event: KeyboardEvent): void {
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !this.open()) {
      event.preventDefault();
      this.openPanel();
    }
  }

  /** PageUp/PageDown anywhere in the panel change the decade (the grid handles its own). */
  protected onPanelKey(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      this.stepDecade(event.key === 'PageUp' ? -1 : 1);
    }
  }

  protected onYearKey(event: KeyboardEvent, year: number): void {
    let target: number;
    switch (event.key) {
      case 'ArrowLeft':
        target = year - 1;
        break;
      case 'ArrowRight':
        target = year + 1;
        break;
      case 'ArrowUp':
        target = year - 5;
        break;
      case 'ArrowDown':
        target = year + 5;
        break;
      case 'PageUp':
        target = year - 10;
        break;
      case 'PageDown':
        target = year + 10;
        break;
      case 'Home':
        target = this.decade();
        break;
      case 'End':
        target = this.decade() + 9;
        break;
      default:
        return;
    }
    event.preventDefault();
    const next = this.clampYear(target);
    this.focusedYear.set(next);
    this.decade.set(decadeOf(next));
    this.afterRender(() => {
      this.focusYear(next);
      this.revealChip(true);
    });
  }

  /** The chips behave like tabs: arrows move along the row and show that decade. */
  protected onChipKey(event: KeyboardEvent, index: number): void {
    const last = this.decades().length - 1;
    let target: number;
    switch (event.key) {
      case 'ArrowLeft':
        target = Math.max(index - 1, 0);
        break;
      case 'ArrowRight':
        target = Math.min(index + 1, last);
        break;
      case 'Home':
        target = 0;
        break;
      case 'End':
        target = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    const d = this.decades()[target];
    if (d === undefined) return;
    this.decade.set(d);
    this.afterRender(() => {
      this.chipFor(d)?.focus();
      this.revealChip(true);
    });
  }

  // ── host listeners ──────────────────────────────────────────
  protected onDocumentPointerDown(event: PointerEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node | null)) {
      this.close(false);
    }
  }

  /** Tabbing out of the menu closes it. (A null target is a click on blank space: ignore.) */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (this.open() && next && !this.host.nativeElement.contains(next)) this.close(false);
  }

  protected onEscape(event: Event): void {
    if (!this.open()) return;
    event.preventDefault();
    event.stopPropagation();
    this.close(true);
  }

  // ── helpers ─────────────────────────────────────────────────
  private clampYear(year: number): number {
    return Math.min(Math.max(year, this.minYear()), this.thisYear);
  }

  private focusYear(year: number): void {
    this.yearButtons()
      .find((b) => b.nativeElement.dataset['year'] === String(year))
      ?.nativeElement.focus();
  }

  private chipFor(decade: number): HTMLButtonElement | undefined {
    return this.chips().find((c) => c.nativeElement.dataset['decade'] === String(decade))
      ?.nativeElement;
  }

  /** Scroll the chip row so the shown decade's chip sits in the middle. */
  private revealChip(smooth: boolean): void {
    const strip = this.strip()?.nativeElement;
    const chip = this.chipFor(this.decade());
    if (!strip || !chip) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    strip.scrollTo({
      left: chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2,
      behavior: smooth && !reduced ? 'smooth' : 'instant',
    });
  }

  /** Run DOM work (focus, scrolling) once the signal change has been rendered. */
  private afterRender(fn: () => void): void {
    afterNextRender(fn, { injector: this.injector });
  }
}
