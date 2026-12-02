import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { Icon, IconName } from '../brand/icon';
import { makeRoomBelow } from './panel-space';
import type { Collection } from '../showcase/collections';

/** One choice in the menu. `value` uses the search page's format: "type:movie" or "theme:horror". */
interface MenuOption {
  readonly value: string;
  /** Full name, shown in the panel (and used for type-to-jump). */
  readonly label: string;
  /** Name on the trigger: the theme's short name, or the label for a media type. */
  readonly short: string;
  readonly icon: IconName;
}

const TYPE_OPTIONS: readonly MenuOption[] = [
  { value: 'type:', label: 'Alle types', short: 'Alle types', icon: 'ph-squares-four' },
  { value: 'type:movie', label: 'Films', short: 'Films', icon: 'ph-film-slate' },
  { value: 'type:series', label: 'Series', short: 'Series', icon: 'ph-television-simple' },
  { value: 'type:episode', label: 'Afleveringen', short: 'Afleveringen', icon: 'ph-queue' },
];

/** Lower case without accents, so "é" matches a typed "e". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

let nextId = 0;

/**
 * The "Type" filter of the search bar: media types and themes in one custom dropdown
 * (a native <select> list cannot be styled on Windows).
 *
 * Renders the trigger (fills its parent slot) and, when open, a listbox panel below it.
 * Keyboard: arrows, Home/End, Enter/Space, Escape, Tab, and a letter jumps to the next
 * option starting with it. Focus moves between the options (roving tabindex).
 */
@Component({
  selector: 'app-type-menu',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-set]': 'isSet()',
    '[class.is-open]': 'open()',
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(focusout)': 'onFocusOut($event)',
    '(window:resize)': 'onResize()',
  },
  template: `
    @let current = selected();
    <button
      #trigger
      type="button"
      class="trigger"
      aria-haspopup="listbox"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="open() ? listId : null"
      [attr.aria-label]="'Type of thema kiezen: ' + current.label"
      (click)="toggle()"
      (keydown)="onTriggerKey($event)"
    >
      <!-- One symbol in front: the funnel, or the theme's own symbol when a theme is chosen. -->
      @if (!current.value.startsWith('theme:')) {
        <app-icon class="lead" name="filter" size="16px" />
      }
      <span class="current">
        @if (current.value.startsWith('theme:')) {
          <span class="mini" aria-hidden="true">
            <app-icon [name]="current.icon" size="16px" />
          </span>
        }
        <span class="text">{{ current.short }}</span>
      </span>
      @if (isSet()) {
        <span class="clear-slot" aria-hidden="true"></span>
      }
      <app-icon class="chevron" name="chevron-right" size="16px" />
    </button>
    @if (isSet()) {
      <button
        type="button"
        class="clear"
        aria-label="Type-filter wissen"
        title="Filter wissen"
        (click)="clear()"
      >
        <app-icon name="close" size="12px" />
      </button>
    }

    @if (open()) {
      <div
        class="panel"
        role="listbox"
        aria-label="Type of thema"
        [id]="listId"
        [style.--host-left]="anchor().left + 'px'"
        [style.--host-width]="anchor().width + 'px'"
        [style.--space]="space() + 'px'"
        (keydown)="onListKey($event)"
      >
        <div class="group" role="group" [attr.aria-labelledby]="listId + '-type'">
          <span class="heading" aria-hidden="true" [id]="listId + '-type'">Type</span>
          <div class="options">
            @for (o of typeOptions; track o.value; let i = $index) {
              <button
                #option
                type="button"
                role="option"
                class="option"
                [id]="listId + '-' + i"
                [class.selected]="i === selectedIndex()"
                [attr.aria-selected]="i === selectedIndex()"
                [attr.tabindex]="i === active() ? 0 : -1"
                (click)="select(o)"
                (focus)="active.set(i)"
              >
                <span class="badge" aria-hidden="true"
                  ><app-icon [name]="o.icon" size="18px"
                /></span>
                <span class="label">{{ o.label }}</span>
                @if (i === selectedIndex()) {
                  <app-icon class="check" name="check" size="14px" />
                }
              </button>
            }
          </div>
        </div>

        <div class="group" role="group" [attr.aria-labelledby]="listId + '-themes'">
          <span class="heading" aria-hidden="true" [id]="listId + '-themes'">Thema's</span>
          <div class="options">
            @for (o of themeOptions(); track o.value; let j = $index) {
              @let i = j + typeOptions.length;
              <button
                #option
                type="button"
                role="option"
                class="option"
                [id]="listId + '-' + i"
                [class.selected]="i === selectedIndex()"
                [attr.aria-selected]="i === selectedIndex()"
                [attr.tabindex]="i === active() ? 0 : -1"
                (click)="select(o)"
                (focus)="active.set(i)"
              >
                <span class="badge" aria-hidden="true">
                  <app-icon [name]="o.icon" size="18px" />
                </span>
                <span class="label">{{ o.label }}</span>
                @if (i === selectedIndex()) {
                  <app-icon class="check" name="check" size="14px" />
                }
              </button>
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      flex: 1 1 auto;
      align-self: stretch;
      width: 100%;
      min-width: 0;
    }

    /* ── trigger: no box of its own, the parent .field-select paints hover and dividers ── */
    .trigger {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      width: 100%;
      height: 100%;
      min-height: inherit;
      padding: 0 1.1rem;
      border: 0;
      border-radius: inherit;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 0.95rem;
      font-weight: 600;
      text-align: left;
      white-space: nowrap;
      cursor: pointer;
    }

    .trigger:focus-visible {
      outline: none; /* the search panel's ring and the field tint show focus */
    }

    :host(.is-set) .trigger {
      color: var(--text);
    }

    /* The symbol (funnel or theme) in a liquid glass circle, lit on hover and when open. */
    .lead,
    .mini {
      box-sizing: border-box;
      width: var(--icon-btn);
      height: var(--icon-btn);
      padding: 9px; /* 16px symbol in the 34px circle: 9px air on every side */
      border-radius: 50%;
      background: var(--glass-rest);
      box-shadow: var(--glass-rest-shadow);
      transition:
        background 0.2s,
        box-shadow 0.2s,
        color 0.2s;
    }
    :host(.is-open) .lead,
    :host(.is-open) .mini {
      background: var(--glass-bg);
      box-shadow: var(--glass-shadow);
    }
    @media (hover: hover) {
      .trigger:hover .lead,
      .trigger:hover .mini {
        background: var(--glass-bg);
        box-shadow: var(--glass-shadow);
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .trigger[data-touch] .lead,
    .trigger[data-touch] .mini {
      background: var(--glass-bg);
      box-shadow: var(--glass-shadow);
    }

    :host(.is-set) .lead {
      color: var(--orange);
    }

    .current {
      display: flex;
      flex: 1;
      align-items: center;
      gap: 0.45rem;
      min-width: 0;
    }

    /* One line, never cut off: the longest choice (Iconische films) fits, also on phones. */
    .text {
      white-space: nowrap;
    }

    .mini {
      display: inline-grid;
      flex: none;
      place-items: center;
      color: var(--icon-color);
      line-height: 1;
    }

    .chevron {
      color: var(--text-dim);
      rotate: 90deg;
      transition:
        rotate 0.2s ease,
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

    :host(.is-open) .chevron {
      rotate: -90deg;
    }

    /* ── panel ── */
    /*
     * Right-aligned under the trigger, but kept inside the screen gutters: --host-left and
     * --host-width (the trigger's position, measured on open) let clamp() shift it left or
     * right when needed. On phones it spans the whole width, flush with the search panel.
     */
    .panel {
      --w: min(460px, 100vw - 2 * var(--gutter));
      position: absolute;
      /* --to-bar: from this field to the bottom edge of the search bar; then the gap. */
      top: calc(100% + var(--to-bar, 1px) + var(--menu-gap));
      left: clamp(
        var(--gutter) - var(--host-left, 0px),
        var(--host-width, 0px) - var(--w),
        100vw - var(--gutter) - var(--w) - var(--host-left, 0px)
      );
      z-index: 60;
      width: var(--w);
      /* Fits on screen (--space, measured on open), so you scroll inside the panel. */
      max-height: min(var(--space, 520px), 560px);
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 0.75rem;
      border: 1px solid var(--border-strong);
      border-radius: 18px;
      background: var(--bg-solid);
      box-shadow: var(--shadow);
      color: var(--text);
      font-size: 0.92rem;
      font-weight: 500;
      line-height: 1.25;
      text-align: left;
      white-space: normal;
      scrollbar-width: thin;
      scrollbar-color: rgb(254 250 224 / 0.18) transparent;
      transform-origin: top right;
      animation: menu-in 150ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
    }

    @keyframes menu-in {
      from {
        opacity: 0;
        transform: translateY(-6px) scale(0.98);
      }
    }

    .group + .group {
      margin-top: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--border);
    }

    /* Starts exactly where the badges start (option border + padding). */
    .heading {
      display: block;
      margin: 0.25rem calc(0.65rem + 1px) 0.5rem;
      color: var(--text-dim);
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    .options {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.3rem;
    }

    .option {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      min-height: 44px;
      padding: 0.55rem 0.65rem;
      border: 1px solid transparent;
      border-radius: 12px;
      background: transparent;
      color: var(--text);
      font: inherit;
      text-align: left;
      cursor: pointer;
      transition:
        background 0.15s,
        border-color 0.15s;
    }

    .option:focus-visible {
      background: var(--bg-hover);
    }
    @media (hover: hover) {
      .option:hover {
        background: var(--glass-bg);
        box-shadow: var(--glass-shadow);
        -webkit-backdrop-filter: var(--glass-blur);
        backdrop-filter: var(--glass-blur);
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .option[data-touch] {
      background: var(--glass-bg);
      box-shadow: var(--glass-shadow);
      -webkit-backdrop-filter: var(--glass-blur);
      backdrop-filter: var(--glass-blur);
    }

    .option:focus-visible {
      outline: 2px solid var(--orange);
      outline-offset: -2px; /* stays visible inside the scrolling panel */
    }

    /* The chosen option: liquid glass, like every highlight (the check mark stays orange). */
    .option.selected {
      background: var(--glass-bg);
      box-shadow: var(--glass-shadow);
      -webkit-backdrop-filter: var(--glass-blur);
      backdrop-filter: var(--glass-blur);
      font-weight: 700;
    }

    .label {
      flex: 1;
      min-width: 0;
      overflow-wrap: break-word;
      hyphens: auto;
    }

    .check {
      flex: none;
      color: var(--text);
    }

    /* 28px chip: the same icon tile as everywhere else. */
    .badge {
      display: grid;
      flex: none;
      place-items: center;
      width: 28px;
      height: 28px;
      border: 1px solid var(--icon-tile-border);
      border-radius: 9px;
      background: var(--icon-tile-bg);
      color: var(--icon-color);
      line-height: 1;
    }
    .option.selected .badge {
      color: var(--orange);
    }
    @media (hover: hover) {
      .option:hover .badge {
        color: var(--orange);
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .option[data-touch] .badge {
      color: var(--orange);
    }

    /* Desktop: a steady width, so the bar does not jump when the choice changes. */
    @media (min-width: 640.02px) {
      .trigger {
        width: clamp(12rem, 26vw, 15rem);
      }
    }

    @media (max-width: 760px) {
      .trigger {
        gap: 0.5rem;
        padding: 0 0.9rem 0 0.95rem;
      }
    }

    /* Phones: a round glass icon button; an orange dot when a type or theme is chosen. */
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
      /* Only the symbol remains: the (hidden) text area must not push it off-centre. */
      .current {
        display: contents;
      }
      .lead,
      .mini,
      :host(.is-open) .lead,
      :host(.is-open) .mini {
        width: var(--size);
        height: var(--size);
        padding: 0;
        background: none;
        box-shadow: none;
      }
      :host(.is-open) .trigger {
        background: var(--glass-bg);
        box-shadow: var(--glass-shadow);
      }
      .text,
      .chevron,
      .clear-slot,
      .clear {
        display: none;
      }
      .lead,
      .mini {
        margin: 0;
      }
      @media (hover: hover) {
        .trigger:hover,
        .trigger:hover .lead,
        .trigger:hover .mini {
          background: var(--glass-bg);
          box-shadow: var(--glass-shadow);
        }
        .trigger:hover .lead,
        .trigger:hover .mini {
          background: none;
          box-shadow: none;
        }
      }
      /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
      .trigger[data-touch],
      .trigger[data-touch] .lead,
      .trigger[data-touch] .mini {
        background: var(--glass-bg);
        box-shadow: var(--glass-shadow);
      }
      .trigger[data-touch] .lead,
      .trigger[data-touch] .mini {
        background: none;
        box-shadow: none;
      }
      :host(.is-set) .trigger::after {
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
      .panel {
        transform-origin: top center;
      }
    }

    @media (max-width: 359.98px) {
      .options {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .panel {
        animation: none;
      }
      .chevron {
        transition: none;
      }
    }
    /*
     * Clear button (x): sits on a reserved slot just before the chevron, so it never
     * covers the text. It is a sibling of the trigger (no button inside a button).
     */
    :host {
      --pad-r: 1.1rem;
      --gap: 0.625rem;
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
        --gap: 0.5rem;
      }
    }
    @media (max-width: 640px) {
      :host {
        --to-bar: 10px;
        --pad-r: 0.8rem;
        --gap: 0.45rem;
      }

      /*
       * Phones: the trigger is a round icon button; the x would land on top of it, so it is
       * hidden (here, after the base .clear rule, so it wins). The copper dot shows a filter
       * is set; "Alle types" in the panel clears it.
       */
      .chevron,
      .clear-slot,
      .clear {
        display: none;
      }
    }
  `,
})
export class TypeMenu {
  /** 'type:' | 'type:movie' | 'type:series' | 'type:episode' | 'theme:<collection id>' */
  readonly value = input.required<string>();
  readonly themes = input.required<readonly Collection[]>();
  /** A new choice, in the same format as `value`. */
  readonly changed = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly optionEls = viewChildren<ElementRef<HTMLButtonElement>>('option');

  protected readonly listId = `type-menu-${nextId++}`;
  protected readonly typeOptions = TYPE_OPTIONS;

  protected readonly themeOptions = computed<MenuOption[]>(() =>
    this.themes().map((t) => ({
      value: `theme:${t.id}`,
      label: t.short,
      short: t.short,
      icon: t.icon,
    })),
  );

  /** Every option in panel order: the four types, then the themes. */
  private readonly options = computed(() => [...TYPE_OPTIONS, ...this.themeOptions()]);

  /** Index of the current value; an unknown value counts as "Alle types". */
  protected readonly selectedIndex = computed(() =>
    Math.max(
      0,
      this.options().findIndex((o) => o.value === this.value()),
    ),
  );
  protected readonly selected = computed(() => this.options()[this.selectedIndex()]);

  protected readonly open = signal(false);
  /** The option that holds focus (roving tabindex). */
  protected readonly active = signal(0);
  /** The host's place on screen, measured on open, so the panel can stay inside the gutters. */
  protected readonly anchor = signal({ left: 0, width: 0 });
  /** Height the panel may use below the trigger, measured on open (see makeRoomBelow). */
  protected readonly space = signal(520);

  protected toggle(): void {
    if (this.open()) this.close(true);
    else this.openMenu();
  }

  /** A type or theme is chosen (shows the clear button). */
  protected readonly isSet = computed(() => this.value() !== 'type:');

  /** The x: back to "Alle types"; focus goes to the trigger. */
  protected clear(): void {
    this.changed.emit('type:');
    this.close(true);
  }

  protected select(option: MenuOption): void {
    this.changed.emit(option.value);
    this.close(true);
  }

  protected onTriggerKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.open()) this.openMenu();
    }
  }

  protected onListKey(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const last = this.options().length - 1;
    const i = this.active();
    switch (event.key) {
      case 'ArrowDown':
        this.focusOption(Math.min(i + 1, last));
        break;
      case 'ArrowUp':
        this.focusOption(Math.max(i - 1, 0));
        break;
      case 'ArrowRight':
        if (this.sameRow(i, i + 1)) this.focusOption(i + 1);
        break;
      case 'ArrowLeft':
        if (this.sameRow(i, i - 1)) this.focusOption(i - 1);
        break;
      case 'Home':
        this.focusOption(0);
        break;
      case 'End':
        this.focusOption(last);
        break;
      case 'Escape':
        this.close(true);
        break;
      case 'Tab':
        // Let the browser move on: only the active option is tabbable, so Tab goes to the
        // next field and Shift+Tab back to the trigger.
        this.close(false);
        return;
      default:
        // Enter and Space are handled by the button's own click.
        if (event.key.length === 1 && event.key !== ' ') this.jumpTo(event.key);
        return;
    }
    event.preventDefault();
  }

  protected onDocumentPointerDown(event: PointerEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node | null)) {
      this.open.set(false);
    }
  }

  /** Focus went somewhere else on the page (not by mouse): close quietly. */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (this.open() && next && !this.host.nativeElement.contains(next)) this.open.set(false);
  }

  protected onResize(): void {
    if (this.open()) this.measure();
  }

  private openMenu(): void {
    // Make room first (may scroll the page), then measure where the trigger ended up.
    this.space.set(makeRoomBelow(this.host.nativeElement, 440));
    this.measure();
    this.active.set(this.selectedIndex());
    this.open.set(true);
    afterNextRender(() => this.focusOption(this.active()), { injector: this.injector });
  }

  private close(returnFocus: boolean): void {
    // Focus first, so it never falls back to <body> when the panel disappears.
    if (returnFocus) this.trigger().nativeElement.focus();
    this.open.set(false);
  }

  private measure(): void {
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.anchor.set({ left: rect.left, width: rect.width });
  }

  private focusOption(index: number): void {
    this.active.set(index);
    const el = this.optionEls()[index]?.nativeElement;
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'nearest' });
  }

  /** Two options sit side by side in one row of the same section's grid. */
  private sameRow(a: number, b: number): boolean {
    const els = this.optionEls();
    const x = els[a]?.nativeElement;
    const y = els[b]?.nativeElement;
    return (
      !!x && !!y && x.parentElement === y.parentElement && Math.abs(x.offsetTop - y.offsetTop) < 4
    );
  }

  /** Type-to-jump: the next option (after the active one, wrapping) starting with `key`. */
  private jumpTo(key: string): void {
    const letter = fold(key);
    const options = this.options();
    for (let step = 1; step <= options.length; step++) {
      const index = (this.active() + step) % options.length;
      if (fold(options[index].label).startsWith(letter)) {
        this.focusOption(index);
        return;
      }
    }
  }
}
