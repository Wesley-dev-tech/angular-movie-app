/** Breathing room between a dropdown panel and the bottom of the screen. */
const BOTTOM_MARGIN = 16;
/** The panel's gap below the trigger (top: calc(100% + 10px)). */
const PANEL_GAP = 10;
/** Never smaller than this, even on a very short screen. */
const MIN_SPACE = 200;

/**
 * Before a dropdown opens: make sure its panel fits on screen.
 *
 * If there is less room below the trigger than the panel wants, the page scrolls up first
 * (but never so far that the trigger goes under the sticky header). Returns the height the
 * panel may use, so it sets its max-height to that and scrolls inside, with the mouse over
 * the panel, instead of running off the bottom of the screen.
 */
export function makeRoomBelow(trigger: HTMLElement, wanted: number): number {
  const header = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
  const spaceBelow = () =>
    window.innerHeight - trigger.getBoundingClientRect().bottom - PANEL_GAP - BOTTOM_MARGIN;

  let space = spaceBelow();
  if (space < wanted) {
    const room = trigger.getBoundingClientRect().top - header - 12;
    const shift = Math.min(room, wanted - space);
    if (shift > 0) {
      window.scrollBy({ top: shift, behavior: 'instant' });
      space = spaceBelow();
    }
  }
  return Math.max(Math.floor(space), MIN_SPACE);
}
