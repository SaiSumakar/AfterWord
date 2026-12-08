/**
 * Centralized typography configuration for Afterword.
 *
 * - Manrope is used for the interface and for the reader's own words.
 * - Lora, a serif, is used only for quotes from books.
 */

export const fontFamily = {
  app: {
    regular: "Manrope_400Regular",
    medium: "Manrope_500Medium",
    semibold: "Manrope_600SemiBold",
    bold: "Manrope_700Bold",
  },

  reading: {
    regular: "Manrope_400Regular",
    medium: "Manrope_500Medium",
    semibold: "Manrope_600SemiBold",
    bold: "Manrope_700Bold",
  },

  /** Words quoted from a book. */
  quote: {
    regular: "Lora_400Regular",
  },
} as const;

/**
 * Font sizes in logical pixels.
 */
export const fontSize = {
  xs: 11,
  sm: 13,
  md: 14,
  base: 16,
  lg: 18,
  xl: 20,
  "2xl": 24,
  "3xl": 28,
  "4xl": 32,
  "5xl": 40,
} as const;

/**
 * Line height multipliers.
 */
export const lineHeight = {
  tight: 1.2,
  normal: 1.5,
  relaxed: 1.7,
  reading: 1.85,
  /** Note and quote text, at every note text size. */
  note: 1.6,
} as const;

/**
 * Letter spacing in logical pixels.
 */
export const letterSpacing = {
  tight: -0.5,
  normal: 0,
  wide: 0.5,
  wider: 1,
} as const;

/**
 * Standardized semantic typography styles.
 */
export const textStyles = {
  screenTitle: {
    fontFamily: fontFamily.app.bold,
    fontSize: fontSize["2xl"],
    lineHeight: fontSize["2xl"] * lineHeight.tight,
  },

  sectionTitle: {
    fontFamily: fontFamily.app.semibold,
    fontSize: fontSize.xl,
    lineHeight: fontSize.xl * lineHeight.tight,
  },

  cardTitle: {
    fontFamily: fontFamily.app.semibold,
    fontSize: fontSize.lg,
    lineHeight: fontSize.lg * lineHeight.normal,
  },

  body: {
    fontFamily: fontFamily.app.regular,
    fontSize: fontSize.base,
    lineHeight: fontSize.base * lineHeight.normal,
  },

  bodySmall: {
    fontFamily: fontFamily.app.regular,
    fontSize: fontSize.sm,
    lineHeight: fontSize.sm * lineHeight.normal,
  },

  caption: {
    fontFamily: fontFamily.app.medium,
    fontSize: fontSize.xs,
    lineHeight: fontSize.xs * lineHeight.normal,
  },

  readingBody: {
    fontFamily: fontFamily.reading.regular,
    fontSize: fontSize.base,
    lineHeight: fontSize.base * lineHeight.reading,
  },

  button: {
    fontFamily: fontFamily.app.semibold,
    fontSize: fontSize.base,
  },

  input: {
    fontFamily: fontFamily.app.regular,
    fontSize: fontSize.base,
  },

  /** The title field of the note editor. */
  noteTitle: {
    fontFamily: fontFamily.app.bold,
    fontSize: fontSize["2xl"],
    lineHeight: fontSize["2xl"] * lineHeight.tight,
  },

  /** Short emphasised labels, such as "p." before a page number. */
  label: {
    fontFamily: fontFamily.app.semibold,
    fontSize: fontSize.sm,
  },

  /** The large opening quotation mark on quote cards. */
  quoteMark: {
    fontFamily: fontFamily.quote.regular,
    fontSize: fontSize["5xl"],
    lineHeight: fontSize["5xl"],
  },
} as const;

/** Note text size in points for each "Note text size" setting. */
export const noteFontSizes = {
  small: 14,
  medium: 16,
  large: 18,
  "extra-large": 20,
} as const;

/** Previews such as note cards are one step smaller than the editor. */
export const notePreviewStep = 2;

/** Size and line height for note text at `size` points. */
export const noteText = (size: number) => ({
  fontSize: size,
  lineHeight: Math.round(size * lineHeight.note),
});

/** Like `noteText`, in the serif used for quotes. */
export const quoteText = (size: number) => ({
  ...noteText(size),
  fontFamily: fontFamily.quote.regular,
});
