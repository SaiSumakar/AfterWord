/**
 * Shadows for surfaces that float above the page.
 *
 * `boxShadow`, not `elevation`: Android draws elevation shadows outside the view, at full
 * strength even while the screen fades in, so they flashed before the content on tab switches.
 */
export const shadows = {
  /** The floating tab bar. */
  floating: { boxShadow: "0 4px 12px rgba(0, 0, 0, 0.12)" },
  /** Book covers: a small lift so a pale cover still reads as an object. */
  cover: { boxShadow: "0 2px 4px rgba(0, 0, 0, 0.16)" },
  /** The add button. */
  raised: { boxShadow: "0 4px 10px rgba(0, 0, 0, 0.18)" },
} as const;
