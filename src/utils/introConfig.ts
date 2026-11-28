export const INTRO_DISPLAY_DURATION_MS = 2150;
export const INTRO_EXIT_DURATION_MS = 650;

export function getIntroTotalDurationMs(): number {
  return INTRO_DISPLAY_DURATION_MS + INTRO_EXIT_DURATION_MS;
}

export function shouldShowIntro(prefersReducedMotion: boolean): boolean {
  return !prefersReducedMotion;
}
