/**
 * Press feedback and animation timing. Cards and covers shrink slightly when
 * pressed; buttons, rows and icons dim.
 */
export const pressed = {
  dim: { opacity: 0.6 },
  shrink: { transform: [{ scale: 0.97 }] },
} as const;

export const duration = {
  sheetOpen: 250,
  sheetClose: 200,
  tabGlide: 350,
} as const;

/** How firmly the tab highlight settles: 1 has no bounce. */
export const tabGlideDamping = 0.85;
