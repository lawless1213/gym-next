/**
 * Scrolls a horizontal scroller so `item` sits in its middle. Does nothing when everything fits, and only moves the
 * scroller itself (never the page), so it is safe to call on every selection change.
 */
export function centerInScroller(scroller: HTMLElement | null, item: HTMLElement | null, smooth = true) {
  if (!scroller || !item || scroller.scrollWidth <= scroller.clientWidth) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const left = item.offsetLeft - scroller.offsetLeft - (scroller.clientWidth - item.offsetWidth) / 2;
  scroller.scrollTo({ left, behavior: smooth && !reduceMotion ? "smooth" : "auto" });
}
