export const SCROLL_TOP_THRESHOLD_PX = 16;

export function isPageScrolled(scrollY: number, thresholdPx = SCROLL_TOP_THRESHOLD_PX): boolean {
  if (!Number.isFinite(scrollY)) return false;
  return scrollY > thresholdPx;
}

export function shouldRosesFall(scrollY: number, thresholdPx = SCROLL_TOP_THRESHOLD_PX): boolean {
  return !isPageScrolled(scrollY, thresholdPx);
}
