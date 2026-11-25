
/**
 * Centralized typography configuration for Afterword.
 *
 * MVP:
 * - Manrope is used throughout the application.
 * - Application and reading typography are separated
 *   to allow independent customization in future versions.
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
} as const;
