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
import { makeRoomBelow } from './panel-space';

/** Columns in the year grid (also the step for ArrowUp/ArrowDown). */
const COLUMNS = 3;

let nextId = 0;

/**
 * Year filter for the search bar: a trigger ("Alle jaren" or the chosen year) and a panel
 * with "Alle jaren" on top and every year from this year back to `firstYear`, newest
 * first, in a scrollable grid. No future years.
 *
 * Keyboard: arrows move through the grid (←/→ one year, ↑/↓ one row), PageUp/PageDown
 * jump four rows, Home/End go to the newest/oldest year, Enter/Space pick, Escape closes.
 * All state lives in signals.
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
      <app-icon class="lead" name="calendar" size="16px" />
      <!-- The hidden "Alle jaren" keeps the width steady when a year is shown. -->
      <span class="label">
        <span class="sizer" aria-hidden="true">Alle jaren</span>
        <span class="text">{{ label() }}</span>
      </span>
      @if (selected() !== null) {
        <span class="clear-slot" aria-hidden="true"></span>
      }
      <app-icon class="chevron" name="chevron-right" size="16px" />
    </button>
    @if (selected() !== null) {
      <button
        type="button"
        class="clear"
        aria-label="Jaar-filter wissen"
        title="Filter wissen"
        (click)="clear()"
      >
        <app-icon name="close" size="12px" />
      </button>
    }

    @if (open()) {
      <div
        class="panel"
        [id]="panelId"
        role="dialog"
        aria-label="Jaar kiezen"
        tabindex="-1"
        [style.--space]="space() + 'px'"
      >
        <button
          #allButton
          type="button"
          class="option"
          [attr.aria-pressed]="selected() === null"
          (click)="pick('')"
          (keydown.arrowdown)="$event.preventDefault(); focusYear(years()[0])"
        >
          <span>Alle jaren</span>
          @if (selected() === null) {
            <app-icon class="check" name="check" size="15px" />
          }
        </button>

        <p class="heading" [id]="panelId + '-label'">Kies een jaar</p>

        <div #scroller class="years" role="group" [attr.aria-labelledby]="panelId + '-label'">
          @for (year of years(); track year) {
            <button
              #yearButton
              type="button"
              class="year"
              [attr.data-year]="year"
              [class.is-now]="year === thisYear"
              [attr.aria-pressed]="year === selected()"
              [tabindex]="year === activeYear() ? 0 : -1"
              (focus)="focusedYear.set(year)"
              (click)="pick(String(year))"
              (keydown)="onYearKey($event, year)"
            >
              {{ year }}
              @if (year === thisYear) {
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
    /* The calendar in a liquid glass circle, lit on hover and when the panel is open. */
    .lead {
      box-sizing: border-box;
      width: var(--icon-btn);
      height: var(--icon-btn);
      padding: 9px;
      border-radius: 50%;
      background: var(--glass-rest);
      box-shadow: var(--glass-rest-shadow);
      transition:
        background 0.2s,
        box-shadow 0.2s,
        color 0.2s;
    }
    .trigger[aria-expanded='true'] .lead {
      background: var(--glass-bg);
      box-shadow: var(--glass-shadow);
    }
    @media (hover: hover) {
      .trigger:hover .lead {
        background: var(--glass-bg);
        box-shadow: var(--glass-shadow);
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .trigger[data-touch] .lead {
      background: var(--glass-bg);
      box-shadow: var(--glass-shadow);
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
      white-space: nowrap;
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
    :host(:focus-within) .chevron {
      color: var(--text);
    }
    @media (hover: hover) {
      .trigger:hover .chevron {
        color: var(--text);
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .trigger[data-touch] .chevron {
      color: var(--text);
    }
    .trigger[aria-expanded='true'] .chevron {
      rotate: -90deg;
      color: var(--text);
    }

    /*
     * ── panel: same look as the type menu ──
     * One left edge for everything: the text of "Alle jaren", the heading and every year
     * start --in from the inside of their row (the 1px is the option border).
     */
    .panel {
      --in: calc(0.85rem + 1px);
      position: absolute;
      /* --to-bar: from this field to the bottom edge of the search bar; then the gap. */
      top: calc(100% + var(--to-bar, 1px) + var(--menu-gap));
      right: 0;
      z-index: 60;
      display: grid;
      gap: 0.6rem;
      width: 272px;
      max-width: calc(100vw - 2 * var(--gutter));
      padding: 0.75rem;
      border: 1px solid var(--border-strong);
      border-radius: 18px;
      background: var(--bg-solid);
      box-shadow: var(--shadow);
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
    .heading {
      margin: 0.15rem var(--in) -0.1rem;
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
    @media (hover: hover) {
      .option:hover,
      .year:hover {
        background: var(--glass-bg);
        box-shadow: var(--glass-shadow);
        -webkit-backdrop-filter: var(--glass-blur);
        backdrop-filter: var(--glass-blur);
        color: var(--text);
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .option[data-touch],
    .year[data-touch] {
      background: var(--glass-bg);
      box-shadow: var(--glass-shadow);
      -webkit-backdrop-filter: var(--glass-blur);
      backdrop-filter: var(--glass-blur);
      color: var(--text);
    }
    .option:focus-visible,
    .year:focus-visible {
      outline-offset: 1px;
    }
    /* The chosen year: liquid glass, like every highlight. */
    .option[aria-pressed='true'],
    .year[aria-pressed='true'] {
      background: var(--glass-bg);
      box-shadow: var(--glass-shadow);
      -webkit-backdrop-filter: var(--glass-blur);
      backdrop-filter: var(--glass-blur);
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
    }
    .check {
      color: var(--text);
    }

    /* ── year grid: 3 columns, newest first, scrolls inside the panel ── */
    .years {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr)); /* = COLUMNS */
      gap: 0.3rem;
      /* Five rows, or less when the screen is short: the panel always fits on screen. */
      max-height: min(calc(5 * 44px + 4 * 0.3rem), calc(var(--space, 400px) - 118px));
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: rgb(254 250 224 / 0.2) transparent;
    }
    .year {
      position: relative;
      min-height: 44px;
      padding: 0;
      color: var(--text-muted);
      text-align: center; /* centred in its glass button */
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .year[aria-pressed='true'] {
      color: var(--orange);
    }
    /* This year: a small sun-coloured dot under the number. */
    .year.is-now {
      color: var(--text);
    }
    .year.is-now::after {
      content: '';
      position: absolute;
      bottom: 6px;
      left: calc(50% - 2px); /* centred under the year */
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
    /* Phones: same compact panel as on desktop (three columns, years close together),
       anchored on the right under the Jaar field. */
    /* Phones: a round glass icon button; an orange dot when a year is chosen. */
    @media (max-width: 640px) {
      .trigger {
        position: relative;
        display: grid;
        place-items: center;
        gap: 0;
        width: var(--icon-btn);
        height: var(--icon-btn);
        min-height: 0;
        padding: 0;
        border-radius: 50%;
        background: rgb(254 250 224 / 0.12);
        box-shadow:
          inset 0 0 0 1px rgb(254 250 224 / 0.22),
          inset 0 1px 0 rgb(254 250 224 / 0.38);
        -webkit-backdrop-filter: var(--glass-blur);
        backdrop-filter: var(--glass-blur);
      }
      .label,
      .chevron,
      .clear-slot,
      .clear {
        display: none;
      }
      /* Phones: the trigger itself is the glass circle. */
      .lead,
      .trigger[aria-expanded='true'] .lead {
        width: var(--size);
        height: var(--size);
        padding: 0;
        background: none;
        box-shadow: none;
      }
      .trigger[aria-expanded='true'] {
        background: var(--glass-bg);
        box-shadow: var(--glass-shadow);
      }
      @media (hover: hover) {
        .trigger:hover {
          background: var(--glass-bg);
          box-shadow: var(--glass-shadow);
        }
        .trigger:hover .lead {
          background: none;
          box-shadow: none;
        }
      }
      /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
      .trigger[data-touch] {
        background: var(--glass-bg);
        box-shadow: var(--glass-shadow);
      }
      .trigger[data-touch] .lead {
        background: none;
        box-shadow: none;
      }
      .trigger.is-set::after {
        content: '';
        position: absolute;
        top: 3px;
        right: 3px;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--orange);
        box-shadow: 0 0 0 2px var(--midnight-deep);
      }
    }
    /*
     * Clear button (x): sits on a reserved slot just before the chevron, so it never
     * covers the text. It is a sibling of the trigger (no button inside a button).
     */
    :host {
      --pad-r: 1.1rem;
      --gap: 0.6rem;
    }
    .clear-slot {
      flex: none;
      width: 26px;
    }
    .clear {
      position: absolute;
      top: 50%;
      right: calc(var(--pad-r) + 16px + var(--gap));
      z-index: 1;
      display: grid;
      place-items: center;
      width: 26px;
      height: 26px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: var(--glass-rest);
      box-shadow: var(--glass-rest-shadow);
      color: var(--text-muted);
      translate: 0 -50%;
      cursor: pointer;
      transition:
        background 0.15s,
        color 0.15s;
    }
    .clear:focus-visible {
      background: var(--orange);
      color: var(--accent-ink);
    }
    @media (hover: hover) {
      .clear:hover {
        background: var(--glass-bg);
        box-shadow: var(--glass-shadow);
        color: #fefae0;
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .clear[data-touch] {
      background: var(--glass-bg);
      box-shadow: var(--glass-shadow);
      color: #fefae0;
    }
    @media (max-width: 760px) {
      :host {
        --pad-r: 0.9rem;
        --gap: 0.55rem;
      }
    }
    @media (max-width: 640px) {
      :host {
        --to-bar: 10px;
        --pad-r: 0.8rem;
        --gap: 0.5rem;
      }

      /*
       * Phones: the trigger is a round icon button; the x would land on top of it, so it is
       * hidden (here, after the base .clear rule, so it wins). The copper dot shows a year
       * is set; "Alle jaren" in the panel clears it.
       */
      .chevron,
      .clear-slot,
      .clear {
        display: none;
      }
    }
  `,
})
export class YearMenu {
  /** '' (all years) or 'YYYY'. */
  readonly value = input.required<string>();
  /** Oldest year in the list. */
  readonly firstYear = input(1920);
  /** '' or 'YYYY'; only emitted when it differs from the current value. */
  readonly changed = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly allButton = viewChild<ElementRef<HTMLButtonElement>>('allButton');
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private readonly yearButtons = viewChildren<ElementRef<HTMLButtonElement>>('yearButton');

  protected readonly String = String;
  protected readonly panelId = `year-menu-${nextId++}`;
  protected readonly thisYear = new Date().getFullYear();
  protected readonly open = signal(false);
  /** Height the panel may use below the trigger, measured on open (see makeRoomBelow). */
  protected readonly space = signal(400);

  /** The chosen year as a number, or null for "Alle jaren". */
  protected readonly selected = computed(() =>
    /^\d{4}$/.test(this.value()) ? Number(this.value()) : null,
  );
  protected readonly label = computed(() => this.value() || 'Alle jaren');

  /** This year down to firstYear: newest first, never a year in the future. */
  protected readonly years = computed(() => {
    const oldest = Math.min(this.firstYear(), this.thisYear);
    return Array.from({ length: this.thisYear - oldest + 1 }, (_, i) => this.thisYear - i);
  });

  /** The year that has focus (roving tabindex); resets to the chosen year on every open. */
  protected readonly focusedYear = linkedSignal<boolean, number | null>({
    source: this.open,
    computation: () => this.selected(),
  });
  protected readonly activeYear = computed(() => this.focusedYear() ?? this.years()[0]);

  protected toggle(): void {
    if (this.open()) this.close(false);
    else this.openPanel();
  }

  private openPanel(): void {
    this.space.set(makeRoomBelow(this.host.nativeElement, 360));
    this.open.set(true);
    this.afterRender(() => {
      const year = this.selected();
      if (year === null) {
        this.allButton()?.nativeElement.focus();
      } else {
        this.focusYear(year, 'center');
      }
    });
  }

  private close(returnFocus: boolean): void {
    this.open.set(false);
    if (returnFocus) this.trigger().nativeElement.focus();
  }

  /** The x: back to "Alle jaren"; focus goes to the trigger. */
  protected clear(): void {
    this.changed.emit('');
    this.close(true);
  }

  protected pick(value: string): void {
    if (value !== this.value()) this.changed.emit(value);
    this.close(true);
  }

  protected onTriggerKey(event: KeyboardEvent): void {
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !this.open()) {
      event.preventDefault();
      this.openPanel();
    }
  }

  protected onYearKey(event: KeyboardEvent, year: number): void {
    const years = this.years();
    const index = years.indexOf(year);
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: COLUMNS,
      ArrowUp: -COLUMNS,
      PageDown: COLUMNS * 4,
      PageUp: -COLUMNS * 4,
    };
    let target: number | undefined;
    if (event.key in steps) target = index + steps[event.key]!;
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = years.length - 1;
    else return;
    event.preventDefault();
    // Going up from the first row moves to "Alle jaren".
    if (target < 0 && (event.key === 'ArrowUp' || event.key === 'PageUp')) {
      this.allButton()?.nativeElement.focus();
      return;
    }
    const next = years[Math.max(0, Math.min(years.length - 1, target))];
    if (next !== undefined) this.focusYear(next, 'nearest');
  }

  protected focusYear(year: number, block: ScrollLogicalPosition = 'nearest'): void {
    this.focusedYear.set(year);
    this.afterRender(() => {
      const button = this.yearButtons().find(
        (b) => b.nativeElement.dataset['year'] === String(year),
      )?.nativeElement;
      if (!button) return;
      // Scroll only inside the year list, not the page.
      const list = this.scroller()?.nativeElement;
      if (list && block === 'center') {
        list.scrollTop = button.offsetTop - list.clientHeight / 2 + button.offsetHeight / 2;
      }
      button.focus({ preventScroll: block === 'center' });
    });
  }

  protected onDocumentPointerDown(event: PointerEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.close(false);
    }
  }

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

  private afterRender(fn: () => void): void {
    afterNextRender(fn, { injector: this.injector });
  }
}
