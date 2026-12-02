/**
 * The header menu under a finger: one drop of liquid glass that you slide from button to
 * button, like the tab bar on an iPhone.
 *
 * Put a finger on the menu and the glass of the current page flows to it; slide and it
 * follows the finger, growing and shrinking with the button below it; let go and it settles
 * on that button, which opens. Sliding well away from the menu and letting go cancels: the
 * glass flows back and nothing opens.
 *
 * How it works:
 * - the glass is one element (`.nav-glass`) inside the menu, moved by this file; while it is
 *   in use the menu carries `data-sliding` and the button under it `data-lit` (see app.css);
 * - at rest the glass is hidden and the current page shows its own, identical glass, so
 *   nothing has to be measured until a finger arrives and resizing or loading fonts can
 *   never leave it in the wrong place;
 * - the position eases towards the finger in small steps per frame, which gives the liquid
 *   feel and one smooth movement for flowing in, following and settling.
 *
 * Only for touch and pen. A mouse keeps the hover per button, the keyboard its focus ring.
 */

/** Follow speed: in this time (ms) the glass covers about two thirds of the way to the finger. */
const EASE_MS = 70;
/** While a finger holds it, the glass is this many px bigger on every side: it "lifts". */
const LIFT = 2;
/** Let go further than this (px) from the menu and nothing opens. */
const REACH = 48;
/** After letting go, wait at most this long (ms) for the new page to become the current one. */
const WAIT_FOR_PAGE = 1500;
/** The browser's own click after a touch is ignored this long (ms): the slide opened the page. */
const SWALLOW_CLICK_MS = 700;

interface Box {
  readonly el: HTMLElement;
  readonly left: number;
  readonly width: number;
}

interface Glass {
  /** Left edge and width in px, inside the menu. */
  x: number;
  w: number;
  /** Lift: extra px on every side. */
  g: number;
  /** Opacity. */
  a: number;
}

/**
 * Makes the menu `nav` slidable. It needs a `.nav-glass` element and its buttons as `<a>`
 * elements inside; the current page is the one with the class `active`.
 * Returns a function that removes it again.
 */
export function attachNavGlass(nav: HTMLElement): () => void {
  const glass = nav.querySelector<HTMLElement>('.nav-glass');
  const view = nav.ownerDocument.defaultView;
  if (!glass || !view) return () => {};

  let phase: 'idle' | 'drag' | 'settle' = 'idle';
  let pointerId: number | null = null;
  let boxes: Box[] = [];
  let top = 0;
  let height = 0;
  const cur: Glass = { x: 0, w: 0, g: 0, a: 0 };
  const aim: Glass = { x: 0, w: 0, g: 0, a: 0 };
  /** The button the finger let go on (null: none, or cancelled). */
  let picked: HTMLElement | null = null;
  let settleFrom = 0;
  let swallowUntil = 0;
  let frame = 0;
  let lastTime = 0;

  /** Reduced motion asked for: the glass sits under the finger at once, without easing. */
  let instant = false;
  const reducedMotion = (): boolean =>
    typeof view.matchMedia === 'function' &&
    view.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const measure = (): void => {
    boxes = Array.from(nav.querySelectorAll<HTMLElement>('a')).map((el) => ({
      el,
      left: el.offsetLeft,
      width: el.offsetWidth,
    }));
    top = boxes[0]?.el.offsetTop ?? 0;
    height = boxes[0]?.el.offsetHeight ?? 0;
  };

  const activeBox = (): Box | undefined => boxes.find((b) => b.el.classList.contains('active'));

  const light = (el: HTMLElement | null): void => {
    for (const b of boxes) {
      if (b.el === el) b.el.setAttribute('data-lit', '');
      else b.el.removeAttribute('data-lit');
    }
  };

  /** Aim at a button: exactly over it. */
  const aimAtBox = (box: Box): void => {
    aim.x = box.left;
    aim.w = box.width;
    aim.a = 1;
  };

  /** Nothing chosen: back to the current page, or fade out when no menu page is open. */
  const aimAtRest = (): void => {
    const home = activeBox();
    if (home) aimAtBox(home);
    else aim.a = 0;
    light(home?.el ?? null);
  };

  /**
   * Aim at the finger. Between two buttons the glass is centred on the finger and its width
   * goes smoothly from one button's width to the other's; it never leaves the row of
   * buttons. Returns the button it is (mostly) over, or null when the finger is far away.
   */
  const aimAtFinger = (clientX: number, clientY: number): Box | null => {
    const rect = nav.getBoundingClientRect();
    const near =
      clientX > rect.left - REACH &&
      clientX < rect.right + REACH &&
      clientY > rect.top - REACH &&
      clientY < rect.bottom + REACH;
    if (!near || !boxes.length) {
      aimAtRest();
      return null;
    }
    const first = boxes[0];
    const last = boxes[boxes.length - 1];
    const centre = (b: Box): number => b.left + b.width / 2;
    const fingerX = clientX - rect.left - nav.clientLeft;
    const x = Math.min(Math.max(fingerX, centre(first)), centre(last));
    let from = first;
    let to = first;
    for (let i = 0; i < boxes.length - 1; i++) {
      if (x >= centre(boxes[i])) {
        from = boxes[i];
        to = boxes[i + 1];
      }
    }
    const span = centre(to) - centre(from);
    const t = span > 0 ? (x - centre(from)) / span : 0;
    aim.w = from.width + (to.width - from.width) * t;
    aim.x = x - aim.w / 2;
    aim.a = 1;
    const over = t < 0.5 ? from : to;
    light(over.el);
    return over;
  };

  const render = (): void => {
    glass.style.top = `${top - cur.g}px`;
    glass.style.height = `${height + 2 * cur.g}px`;
    glass.style.width = `${cur.w + 2 * cur.g}px`;
    glass.style.transform = `translate3d(${cur.x - cur.g}px, 0, 0)`;
    glass.style.opacity = `${cur.a}`;
  };

  const finish = (): void => {
    view.cancelAnimationFrame(frame);
    frame = 0;
    phase = 'idle';
    pointerId = null;
    picked = null;
    nav.removeAttribute('data-sliding');
    light(null);
    glass.style.opacity = '';
  };

  const step = (time: number): void => {
    const dt = Math.min(64, Math.max(0, time - lastTime));
    lastTime = time;
    const k = instant ? 1 : 1 - Math.exp(-dt / EASE_MS);
    cur.x += (aim.x - cur.x) * k;
    cur.w += (aim.w - cur.w) * k;
    cur.g += (aim.g - cur.g) * k;
    cur.a += (aim.a - cur.a) * k;

    if (phase === 'settle') {
      const arrived =
        Math.abs(aim.x - cur.x) < 0.4 &&
        Math.abs(aim.w - cur.w) < 0.4 &&
        Math.abs(aim.g - cur.g) < 0.2 &&
        Math.abs(aim.a - cur.a) < 0.02;
      if (arrived) {
        if (!picked || picked.classList.contains('active')) {
          // The page's own glass is in exactly this place: swap without anyone seeing it.
          finish();
          return;
        }
        if (time - settleFrom > WAIT_FOR_PAGE) {
          // The page did not open (offline, an error): back to where we were.
          picked = null;
          aimAtRest();
        }
      }
    }
    render();
    frame = view.requestAnimationFrame(step);
  };

  const run = (): void => {
    if (frame) return;
    lastTime = view.performance.now();
    frame = view.requestAnimationFrame(step);
  };

  /** The finger is gone: settle on `box` and open it, or (null) go back without opening. */
  const release = (box: Box | null): void => {
    pointerId = null;
    phase = 'settle';
    settleFrom = view.performance.now();
    aim.g = 0;
    if (!box) {
      picked = null;
      aimAtRest();
      run();
      return;
    }
    picked = box.el;
    aimAtBox(box);
    light(box.el);
    run();
    // Open it ourselves (a slide ends on another button than it started on, so the browser
    // sends no click, or one for the wrong button); the browser's own click is ignored.
    swallowUntil = Date.now() + SWALLOW_CLICK_MS;
    box.el.click();
  };

  const onDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    measure();
    if (!boxes.length) return;
    pointerId = event.pointerId;
    picked = null;
    instant = reducedMotion();
    if (phase === 'idle') {
      // Start on the current page's glass; with no current page, fade in under the finger.
      const home = activeBox();
      aimAtFinger(event.clientX, event.clientY);
      cur.x = home ? home.left : aim.x;
      cur.w = home ? home.width : aim.w;
      cur.g = 0;
      cur.a = home ? 1 : 0;
      render();
      nav.setAttribute('data-sliding', '');
    } else {
      aimAtFinger(event.clientX, event.clientY);
    }
    phase = 'drag';
    aim.g = LIFT;
    run();
  };

  const onMove = (event: PointerEvent): void => {
    if (phase !== 'drag' || event.pointerId !== pointerId) return;
    aimAtFinger(event.clientX, event.clientY);
  };

  const onUp = (event: PointerEvent): void => {
    if (phase !== 'drag' || event.pointerId !== pointerId) return;
    release(aimAtFinger(event.clientX, event.clientY));
  };

  const onCancel = (event: PointerEvent): void => {
    if (phase !== 'drag' || event.pointerId !== pointerId) return;
    release(null);
  };

  const onClick = (event: MouseEvent): void => {
    if (event.isTrusted && Date.now() < swallowUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  /** No long-press menu on a link while a finger is sliding the glass. */
  const onContextMenu = (event: Event): void => {
    if (phase === 'drag') event.preventDefault();
  };

  nav.addEventListener('pointerdown', onDown);
  nav.addEventListener('pointermove', onMove);
  nav.addEventListener('pointerup', onUp);
  nav.addEventListener('pointercancel', onCancel);
  nav.addEventListener('click', onClick, true);
  nav.addEventListener('contextmenu', onContextMenu);

  return () => {
    finish();
    nav.removeEventListener('pointerdown', onDown);
    nav.removeEventListener('pointermove', onMove);
    nav.removeEventListener('pointerup', onUp);
    nav.removeEventListener('pointercancel', onCancel);
    nav.removeEventListener('click', onClick, true);
    nav.removeEventListener('contextmenu', onContextMenu);
  };
}
