/**
 * Touch highlight: what `:hover` is for a mouse, for a finger.
 *
 * Every hover rule in the app lives inside `@media (hover: hover)`, so a touch screen never
 * shows it (a hover would stick after the tap). This gives fingers the same highlight: as
 * long as a finger is on the screen, the element under it and all its ancestors carry the
 * attribute `data-touch` (exactly the elements `:hover` would match), and each hover rule has
 * a twin selector `[data-touch]` right below it.
 *
 * Always visible, like on an iPhone:
 * - it shows the moment the finger lands, for a tap, a long press and a scroll alike;
 * - it follows the finger: slide onto another button or poster and that one lights up;
 * - while the page scrolls under the finger it stays on (touch events keep coming during a
 *   scroll; pointer events stop there, which is why this file listens to touch events);
 * - it stays for a moment after the finger lifts (LINGER): a finger covers what it presses,
 *   so most of the highlight is seen right after the tap.
 *
 * A long press on a link or button only shows this highlight: the menu a phone would open
 * there (open in new tab, copy, ...) is switched off, see also styles.css.
 *
 * A mouse is left alone: it has the real `:hover`.
 */

/** The attribute the CSS twins match on. */
export const TOUCH_ATTR = 'data-touch';

/** The highlight stays this long (ms) after the finger lifts, so a tap is always seen. */
const LINGER = 320;

/** Starts the touch highlight for a document. Returns a function that stops it again. */
export function installTouchHighlight(doc: Document): () => void {
  const view = doc.defaultView;
  if (!view) return () => {};

  /** The finger that carries the highlight (null: no finger on the screen). */
  let touchId: number | null = null;
  let x = 0;
  let y = 0;
  /** The element under the finger, and the elements that carry the attribute for it. */
  let under: Element | null = null;
  let lit = new Set<Element>();
  let frame = 0;
  let hideTimer: number | undefined;

  /** The element and its ancestors, like :hover; <body> and <html> stay out of it. */
  const chainOf = (el: Element | null): Set<Element> => {
    const chain = new Set<Element>();
    for (; el && el !== doc.body && el !== doc.documentElement; el = el.parentElement) {
      chain.add(el);
    }
    return chain;
  };

  /** Moves the highlight to `el` (null: off). Only the elements that change are touched. */
  const light = (el: Element | null): void => {
    if (el === under) return;
    under = el;
    const next = chainOf(el);
    for (const old of lit) if (!next.has(old)) old.removeAttribute(TOUCH_ATTR);
    for (const now of next) if (!lit.has(now)) now.setAttribute(TOUCH_ATTR, '');
    lit = next;
  };

  const find = (touches: TouchList): Touch | undefined => {
    for (let i = 0; i < touches.length; i++) {
      if (touches[i].identifier === touchId) return touches[i];
    }
    return undefined;
  };

  /** Once per frame: what is under the finger now? (It moved, or the page scrolled.) */
  const follow = (): void => {
    frame = 0;
    if (touchId !== null) light(doc.elementFromPoint(x, y));
  };

  const off = (): void => {
    view.clearTimeout(hideTimer);
    hideTimer = undefined;
    view.cancelAnimationFrame(frame);
    frame = 0;
    touchId = null;
    light(null);
  };

  const onStart = (event: TouchEvent): void => {
    // A second finger (pinch): the first one keeps the highlight.
    if (touchId !== null && event.touches.length > event.changedTouches.length) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    view.clearTimeout(hideTimer);
    hideTimer = undefined;
    touchId = touch.identifier;
    x = touch.clientX;
    y = touch.clientY;
    light(event.target instanceof view.Element ? event.target : null);
  };

  const onMove = (event: TouchEvent): void => {
    const touch = find(event.changedTouches);
    if (!touch) return;
    x = touch.clientX;
    y = touch.clientY;
    if (!frame) frame = view.requestAnimationFrame(follow);
  };

  const onEnd = (event: TouchEvent): void => {
    if (!find(event.changedTouches)) return;
    touchId = null;
    view.cancelAnimationFrame(frame);
    frame = 0;
    view.clearTimeout(hideTimer);
    hideTimer = view.setTimeout(() => light(null), LINGER);
  };

  /** A long press on a link or button: no menu from the phone, only the highlight. */
  const onContextMenu = (event: Event): void => {
    if (touchId === null) return;
    const target = event.target;
    if (target instanceof view.Element && target.closest('a, button')) event.preventDefault();
  };

  const onHidden = (): void => {
    if (doc.hidden) off();
  };

  const options: AddEventListenerOptions = { capture: true, passive: true };
  doc.addEventListener('touchstart', onStart, options);
  doc.addEventListener('touchmove', onMove, options);
  doc.addEventListener('touchend', onEnd, options);
  doc.addEventListener('touchcancel', onEnd, options);
  doc.addEventListener('contextmenu', onContextMenu, true);
  doc.addEventListener('visibilitychange', onHidden);

  return () => {
    off();
    doc.removeEventListener('touchstart', onStart, options);
    doc.removeEventListener('touchmove', onMove, options);
    doc.removeEventListener('touchend', onEnd, options);
    doc.removeEventListener('touchcancel', onEnd, options);
    doc.removeEventListener('contextmenu', onContextMenu, true);
    doc.removeEventListener('visibilitychange', onHidden);
  };
}
