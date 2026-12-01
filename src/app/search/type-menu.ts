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
} from '@angular/core';
import { Icon } from '../brand/icon';
import type { Collection } from '../showcase/collections';

/** One choice in the menu. `value` uses the search page's format: "type:movie" or "theme:horror". */
interface MenuOption {
  readonly value: string;
  /** Full name, shown in the panel (and searched when typing). */
  readonly label: string;
  /** Name in the input: the theme's short name, or the label for a media type. */
  readonly short: string;
  readonly emoji: string;
  readonly flags?: readonly string[];
  readonly tint?: readonly [string, string];
}

const TYPE_OPTIONS: readonly MenuOption[] = [
  { value: 'type:', label: 'Alle types', short: 'Alle types', emoji: '🎞️' },
  { value: 'type:movie', label: 'Films', short: 'Films', emoji: '🎬' },
  { value: 'type:series', label: 'Series', short: 'Series', emoji: '📺' },
  { value: 'type:episode', label: 'Afleveringen', short: 'Afleveringen', emoji: '🧩' },
];

/** Lower case without accents, so "é" matches a typed "e". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

let nextId = 0;

/**
 * The "Type" filter of the search bar: a combobox for media types and themes.
 *
 * The input shows the current choice. Typing filters the panel below it (case and accent
 * insensitive, anywhere in the name); the chevron shows the full list. Focus stays in the
 * input the whole time: the highlighted option is announced via aria-activedescendant.
 *
 * Keyboard: ArrowDown/ArrowUp move the highlight (and open the list), Enter picks the
 * highlighted option, Escape restores the current choice and closes. Leaving the field
 * (Tab, click outside) without picking also restores the current choice.
 */
@Component({
  selector: 'app-type-menu',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-set]': "value() !== 'type:'",
    '[class.is-open]': 'open()',
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(focusout)': 'onFocusOut($event)',
    '(window:resize)': 'onResize()',
  },
  template: `
    <div class="combo" (mousedown)="onComboMouseDown($event)">
      <app-icon class="lead" name="filter" size="18px" />
      <input
        #input
        type="text"
        class="input"
        role="combobox"
        aria-label="Type of thema"
        aria-autocomplete="list"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        enterkeyhint="done"
        placeholder="Type of thema…"
        [class.editing]="editing()"
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="open() ? listId : null"
        [attr.aria-activedescendant]="activeId()"
        [value]="text()"
        (input)="onInput()"
        (focus)="onFocus()"
        (click)="onInputClick()"
        (mousedown)="onInputMouseDown()"
        (mouseup)="onInputMouseUp($event)"
        (keydown)="onKey($event)"
      />
      <span class="actions">
        @if (isSet()) {
          <button
            type="button"
            class="clear"
            aria-label="Type-filter wissen"
            (mousedown)="$event.preventDefault()"
            (click)="clear()"
          >
            <app-icon name="close" size="14px" />
          </button>
        }
        <button
          type="button"
          class="toggle"
          tabindex="-1"
          aria-label="Alle types en thema's tonen"
          [attr.aria-expanded]="open()"
          [attr.aria-controls]="open() ? listId : null"
          (mousedown)="$event.preventDefault()"
          (click)="toggleList()"
        >
          <app-icon class="chevron" name="chevron-right" size="16px" />
        </button>
      </span>
    </div>

    @if (open()) {
      @let m = matches();
      @let current = selected().value;
      <!-- mousedown is cancelled so focus stays in the input while picking. -->
      <div
        #panel
        class="panel"
        [style.--host-left]="anchor().left + 'px'"
        [style.--host-width]="anchor().width + 'px'"
        (mousedown)="$event.preventDefault()"
        (pointerdown)="lastPointer = $event.pointerType"
      >
        <div role="listbox" aria-label="Type of thema" [id]="listId">
          @if (m.types.length) {
            <div class="group" role="group" [attr.aria-labelledby]="listId + '-type'">
              <span class="heading" aria-hidden="true" [id]="listId + '-type'">Type</span>
              <div class="options">
                @for (o of m.types; track o.value; let i = $index) {
                  <div
                    role="option"
                    class="option"
                    [id]="optionIds().get(o.value)"
                    [attr.data-index]="i"
                    [class.selected]="o.value === current"
                    [class.active]="i === active()"
                    [attr.aria-selected]="o.value === current"
                    (click)="select(o, true)"
                  >
                    <span class="badge" aria-hidden="true">{{ o.emoji }}</span>
                    <span class="label">{{ o.label }}</span>
                    @if (o.value === current) {
                      <app-icon class="check" name="check" size="14px" />
                    }
                  </div>
                }
              </div>
            </div>
          }

          @if (m.themes.length) {
            <div class="group" role="group" [attr.aria-labelledby]="listId + '-themes'">
              <span class="heading" aria-hidden="true" [id]="listId + '-themes'">Thema's</span>
              <div class="options">
                @for (o of m.themes; track o.value; let j = $index) {
                  @let i = j + m.types.length;
                  <div
                    role="option"
                    class="option"
                    [id]="optionIds().get(o.value)"
                    [attr.data-index]="i"
                    [class.selected]="o.value === current"
                    [class.active]="i === active()"
                    [attr.aria-selected]="o.value === current"
                    [style.--tint-a]="o.tint?.[0]"
                    [style.--tint-b]="o.tint?.[1]"
                    (click)="select(o, true)"
                  >
                    <span class="badge tinted" aria-hidden="true">
                      @if (o.flags; as flags) {
                        <span class="flags">
                          @for (f of flags; track $index) {
                            <span class="flag" [style.background]="f"></span>
                          }
                        </span>
                      } @else {
                        {{ o.emoji }}
                      }
                    </span>
                    <span class="label">{{ o.label }}</span>
                    @if (o.value === current) {
                      <app-icon class="check" name="check" size="14px" />
                    }
                  </div>
                }
              </div>
            </div>
          }
        </div>

        @if (!m.all.length) {
          <p class="empty" role="status">Geen type of thema gevonden</p>
        }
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

    /* ── field: no box of its own, the parent .field-select paints hover and dividers ── */
    .combo {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      width: 100%;
      height: 100%;
      min-height: var(--bar-h, 60px);
      /* The chevron button is 28px wide around a 16px icon: the icon lines up with Jaar's. */
      padding: 0 calc(1.1rem - 6px) 0 1.1rem;
      border-radius: inherit;
      font-size: 0.95rem;
      font-weight: 600;
      white-space: nowrap;
      cursor: text;
    }

    .lead {
      flex: none;
      transition: color 0.2s;
    }

    :host(.is-set) .lead {
      color: var(--orange);
    }

    .input {
      flex: 1 1 0;
      align-self: stretch;
      width: 0;
      min-width: 0;
      padding: 0;
      border: 0;
      border-radius: 0;
      background: none;
      color: var(--text-muted);
      font: inherit;
      text-overflow: ellipsis;
      caret-color: var(--orange);
      outline: none; /* the search panel's ring and the field tint show focus */
      appearance: none;
    }

    .input:focus,
    .input:focus-visible {
      outline: none;
    }

    :host(.is-set) .input,
    .input.editing {
      color: var(--text);
    }

    .input::placeholder {
      color: var(--text-dim);
      opacity: 1;
    }

    .actions {
      display: flex;
      flex: none;
      align-items: center;
      gap: 2px;
    }

    .clear,
    .toggle {
      display: grid;
      place-items: center;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
    }

    /* Small round ✕, only when a type or theme is set. */
    .clear {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: rgb(232 236 247 / 0.08);
      color: var(--text-muted);
      transition:
        background 0.15s,
        color 0.15s;
    }

    .clear:hover {
      background: rgb(232 236 247 / 0.18);
      color: var(--text);
    }

    .clear:focus-visible {
      outline: 2px solid var(--orange);
      outline-offset: 1px;
    }

    .toggle {
      width: 28px;
      height: 36px;
      border-radius: 10px;
      color: var(--text-dim);
    }

    .chevron {
      color: inherit;
      rotate: 90deg;
      transition: rotate 0.2s ease;
    }

    .combo:hover .toggle,
    :host(:focus-within) .toggle {
      color: var(--text);
    }

    :host(.is-open) .chevron {
      rotate: -90deg;
    }

    /* ── panel ── */
    /*
     * Right-aligned under the field, but kept inside the screen gutters: --host-left and
     * --host-width (the field's position, measured on open) let clamp() shift it left or
     * right when needed. On phones it spans the whole width, flush with the search panel.
     */
    .panel {
      --w: min(460px, 100vw - 2 * var(--gutter));
      position: absolute;
      top: calc(100% + 10px);
      left: clamp(
        var(--gutter) - var(--host-left, 0px),
        var(--host-width, 0px) - var(--w),
        100vw - var(--gutter) - var(--w) - var(--host-left, 0px)
      );
      z-index: 60;
      width: var(--w);
      max-height: min(70vh, 520px);
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 0.75rem;
      border: 1px solid var(--border-strong);
      border-radius: 18px;
      background: var(--bg-solid);
      box-shadow:
        var(--shadow),
        0 18px 60px -22px rgb(255 122 26 / 0.35);
      color: var(--text);
      font-size: 0.92rem;
      font-weight: 500;
      line-height: 1.25;
      text-align: left;
      white-space: normal;
      scrollbar-width: thin;
      scrollbar-color: rgb(255 255 255 / 0.18) transparent;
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

    .heading {
      display: block;
      margin: 0.25rem 0.5rem 0.5rem;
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
      text-align: left;
      cursor: pointer;
      user-select: none;
      transition:
        background 0.15s,
        border-color 0.15s;
    }

    .option:hover,
    .option.active {
      background: var(--bg-hover);
    }

    /* The highlighted option (arrow keys / first match): Enter picks this one. */
    .option.active {
      outline: 2px solid var(--orange);
      outline-offset: -2px; /* stays visible inside the scrolling panel */
    }

    .option.selected {
      border-color: rgb(255 122 26 / 0.6);
      background: rgb(255 122 26 / 0.12);
      font-weight: 700;
    }

    .option.selected:hover,
    .option.selected.active {
      background: rgb(255 122 26 / 0.18);
    }

    .label {
      flex: 1;
      min-width: 0;
      overflow-wrap: break-word;
      hyphens: auto;
    }

    .check {
      flex: none;
      color: var(--orange);
    }

    .empty {
      margin: 0;
      padding: 0.9rem 0.65rem;
      color: var(--text-muted);
      text-align: center;
    }

    /* 28px chip: an emoji on a plain tile (types) or on the theme's own tint (themes). */
    .badge {
      display: grid;
      flex: none;
      place-items: center;
      width: 28px;
      height: 28px;
      border: 1px solid var(--border);
      border-radius: 9px;
      background: var(--bg-raised);
      font-family: var(--font-emoji);
      font-size: 16px;
      font-weight: 400;
      line-height: 1;
    }

    .badge.tinted {
      border-color: color-mix(in srgb, var(--tint-a, var(--orange)) 45%, transparent);
      background: linear-gradient(
        135deg,
        color-mix(in srgb, var(--tint-a, var(--orange)) 32%, transparent),
        color-mix(in srgb, var(--tint-b, var(--sun)) 14%, transparent)
      );
    }

    /* CSS flags (see collections.ts), a smaller copy of the theme tiles' pair. */
    .flags {
      position: relative;
      width: 21px;
      height: 16px;
    }

    .flag {
      position: absolute;
      width: 14px;
      height: 10px;
      overflow: hidden;
      border-radius: 2.5px;
      box-shadow:
        0 1px 3px rgb(0 0 0 / 0.35),
        inset 0 0 0 1px rgb(255 255 255 / 0.12);
    }

    .flag::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(
        160deg,
        rgb(255 255 255 / 0.3),
        transparent 45%,
        rgb(0 0 0 / 0.15)
      );
    }

    /* The back flag is smaller and dimmed, so the front flag reads as the main one. */
    .flag:first-child {
      top: 0;
      left: 0;
      rotate: -8deg;
      scale: 0.85;
      filter: brightness(0.7) saturate(0.85);
    }

    .flag:last-child {
      right: 0;
      bottom: 0;
      rotate: 4deg;
    }

    /* Desktop: a steady width, so the bar does not jump while typing or choosing. */
    @media (min-width: 640.02px) {
      .combo {
        width: clamp(11rem, 26vw, 14rem);
      }
    }

    @media (max-width: 760px) {
      .combo {
        gap: 0.5rem;
        padding: 0 calc(0.9rem - 6px) 0 0.95rem;
      }
    }

    @media (max-width: 640px) {
      .combo {
        min-height: 48px;
        gap: 0.45rem;
        padding: 0 calc(0.8rem - 6px) 0 0.85rem;
        font-size: 0.9rem;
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

    /* Touch screens: 16px text, so iOS does not zoom in when the input gets focus. */
    @media (hover: none) and (pointer: coarse) {
      .input {
        font-size: max(16px, 1em);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .panel {
        animation: none;
      }
      .chevron,
      .clear {
        transition: none;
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
  private readonly inputRef = viewChild.required<ElementRef<HTMLInputElement>>('input');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  protected readonly listId = `type-menu-${nextId++}`;

  protected readonly themeOptions = computed<MenuOption[]>(() =>
    this.themes().map((t) => ({
      value: `theme:${t.id}`,
      label: t.title,
      short: t.short,
      emoji: t.emoji,
      flags: t.flags,
      tint: t.tint,
    })),
  );

  /** Every option in panel order: the four types, then the themes. */
  private readonly options = computed(() => [...TYPE_OPTIONS, ...this.themeOptions()]);

  /** Stable element id per option (for aria-activedescendant), by value. */
  protected readonly optionIds = computed(
    () => new Map(this.options().map((o, i) => [o.value, `${this.listId}-opt-${i}`])),
  );

  /** The current choice; an unknown value counts as "Alle types". */
  protected readonly selected = computed(
    () => this.options().find((o) => o.value === this.value()) ?? TYPE_OPTIONS[0],
  );
  protected readonly isSet = computed(() => this.value() !== 'type:');

  /** What the input shows; follows the current choice until the user types. */
  protected readonly text = linkedSignal(() => this.selected().short);
  /** The typed filter; '' shows every option. */
  private readonly filter = signal('');
  /** The user has typed something other than the current choice. */
  protected readonly editing = computed(() => this.text() !== this.selected().short);

  /** The options that match the filter, per group, plus all of them in panel order. */
  protected readonly matches = computed(() => {
    const query = fold(this.filter().trim());
    const keep = (o: MenuOption) =>
      !query || fold(o.label).includes(query) || fold(o.short).includes(query);
    const types = TYPE_OPTIONS.filter(keep);
    const themes = this.themeOptions().filter(keep);
    return { types, themes, all: [...types, ...themes] };
  });

  protected readonly open = signal(false);
  /** Index (in `matches().all`) of the highlighted option, or -1 for none. */
  protected readonly active = signal(-1);
  protected readonly activeId = computed(() => {
    const option = this.open() ? this.matches().all[this.active()] : undefined;
    return option ? (this.optionIds().get(option.value) ?? null) : null;
  });

  /** The host's place on screen, measured on open, so the panel can stay inside the gutters. */
  protected readonly anchor = signal({ left: 0, width: 0 });

  /** Pointer type of the last press in the panel: a tap on a phone closes the keyboard. */
  protected lastPointer = '';
  /** The current mousedown focuses the input: keep the select-all on mouseup. */
  private keepSelection = false;
  /** Focus moved back by code (after clear/toggle): do not open the panel from onFocus. */
  private quietFocus = false;

  // ── input events ──

  protected onFocus(): void {
    this.inputRef().nativeElement.select();
    if (!this.quietFocus) this.openMenu();
  }

  protected onInputMouseDown(): void {
    const input = this.inputRef().nativeElement;
    this.keepSelection = input.ownerDocument.activeElement !== input;
  }

  /** The mouseup after a focusing click would collapse the select-all to a caret. */
  protected onInputMouseUp(event: MouseEvent): void {
    if (this.keepSelection) event.preventDefault();
    this.keepSelection = false;
  }

  protected onInputClick(): void {
    if (!this.open()) this.openMenu();
  }

  /** A press on the field's padding or the filter icon works like a press on the input. */
  protected onComboMouseDown(event: MouseEvent): void {
    if ((event.target as Element | null)?.closest('input, button')) return;
    event.preventDefault();
    const input = this.inputRef().nativeElement;
    if (input.ownerDocument.activeElement !== input) input.focus();
    else if (!this.open()) this.openMenu();
  }

  protected onInput(): void {
    const value = this.inputRef().nativeElement.value;
    this.text.set(value);
    this.filter.set(value);
    if (!this.open()) {
      this.measure();
      this.open.set(true);
    }
    if (fold(value.trim())) {
      // Typing: highlight the first match, and show the list from the top.
      this.active.set(this.matches().all.length ? 0 : -1);
    } else {
      this.active.set(this.selectedIndex());
    }
    this.afterRender(() => this.scrollToActive());
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.isComposing) return;
    this.lastPointer = '';
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!this.open()) {
          this.openMenu();
          return;
        }
        const last = this.matches().all.length - 1;
        if (last < 0) return;
        const i = this.active();
        const next =
          event.key === 'ArrowDown'
            ? i < 0
              ? 0
              : Math.min(i + 1, last)
            : i < 0
              ? last
              : Math.max(i - 1, 0);
        this.moveTo(next);
        return;
      }
      case 'Enter': {
        event.preventDefault(); // never submit the search form
        if (!this.open()) {
          this.openMenu();
          return;
        }
        const option = this.matches().all[this.active()];
        if (option) this.select(option, false);
        return;
      }
      case 'Escape':
        if (this.open() || this.editing()) {
          event.preventDefault();
          event.stopPropagation();
          this.restore();
          this.inputRef().nativeElement.select();
        }
        return;
    }
  }

  // ── buttons ──

  /** The chevron: show the full list, or close it again. Focus stays in the input. */
  protected toggleList(): void {
    if (this.open()) {
      this.restore();
      return;
    }
    this.focusInput();
    this.openMenu();
  }

  /** The ✕: back to "Alle types", focus stays in the input. */
  protected clear(): void {
    if (this.value() !== 'type:') this.changed.emit('type:');
    this.showText(TYPE_OPTIONS[0].short);
    this.close();
    this.focusInput();
  }

  protected select(option: MenuOption, byPointer: boolean): void {
    if (option.value !== this.value()) this.changed.emit(option.value);
    this.showText(option.short);
    this.close();
    if (byPointer && (this.lastPointer === 'touch' || this.lastPointer === 'pen')) {
      this.inputRef().nativeElement.blur(); // hide the phone keyboard, show the results
    } else {
      this.focusInput();
    }
    this.lastPointer = '';
  }

  // ── leaving the field ──

  protected onDocumentPointerDown(event: PointerEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node | null)) {
      this.restore();
    }
  }

  /**
   * Focus moved on (Tab, or to the ✕): restore the current choice and close. A null
   * relatedTarget (window switch, a press on a non-focusable spot) is left to the
   * document pointerdown handler.
   */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (!next || next === this.inputRef().nativeElement) return;
    if (this.open() || this.editing()) this.restore();
  }

  protected onResize(): void {
    if (this.open()) this.measure();
  }

  // ── helpers ──

  /** Index of the current choice in the full list. */
  private selectedIndex(): number {
    return Math.max(0, this.options().indexOf(this.selected()));
  }

  private openMenu(): void {
    if (this.open()) return;
    this.measure();
    this.filter.set('');
    this.active.set(this.selectedIndex());
    this.open.set(true);
    this.afterRender(() => this.scrollToActive());
  }

  private close(): void {
    this.open.set(false);
    this.filter.set('');
    this.active.set(-1);
  }

  /** Back to the current choice: undo the typing and close the panel. */
  private restore(): void {
    this.showText(this.selected().short);
    this.close();
  }

  /** Sets the input text right away (also in the DOM, so the binding can never lag). */
  private showText(text: string): void {
    this.text.set(text);
    this.inputRef().nativeElement.value = text;
  }

  /** Focus the input without opening the panel, with its text selected. */
  private focusInput(): void {
    const input = this.inputRef().nativeElement;
    this.quietFocus = true;
    try {
      input.focus();
    } finally {
      this.quietFocus = false;
    }
    input.select();
  }

  private moveTo(index: number): void {
    if (index === this.active()) return;
    this.active.set(index);
    this.afterRender(() => this.scrollToActive());
  }

  /** Scrolls the panel (never the page) so the highlighted option is fully visible. */
  private scrollToActive(): void {
    const panel = this.panel()?.nativeElement;
    if (!panel) return;
    const index = this.active();
    if (index <= 0) {
      panel.scrollTop = 0;
      return;
    }
    const el = panel.querySelector<HTMLElement>(`[data-index="${index}"]`);
    if (!el) return;
    const margin = 8;
    const box = panel.getBoundingClientRect();
    const top = box.top + panel.clientTop + margin;
    const bottom = box.top + panel.clientTop + panel.clientHeight - margin;
    const rect = el.getBoundingClientRect();
    if (rect.top < top) panel.scrollTop -= top - rect.top;
    else if (rect.bottom > bottom) panel.scrollTop += rect.bottom - bottom;
  }

  private measure(): void {
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.anchor.set({ left: rect.left, width: rect.width });
  }

  private afterRender(fn: () => void): void {
    afterNextRender(fn, { injector: this.injector });
  }
}
