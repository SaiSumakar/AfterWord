/**
 * Corner roles, so the same kind of thing is rounded the same everywhere:
 * sm photos and covers · md fields inside a card · lg cards and the add button (`card.radius`)
 * · 2xl sheets and dialogs · full pills (buttons, chips, search, progress).
 */
export const radius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 28,
  full: 9999,
} as const;