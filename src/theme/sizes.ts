import { StyleSheet } from "react-native";

import { radius } from "./radius";
import { spacing } from "./spacing";

export const iconSize = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 28,
  "2xl": 32,
} as const;

export const buttonSize = {
  xs: 32,
  sm: 36,
  md: 44,
  lg: 52,
  fab: 60,
} as const;

export const inputSize = {
  sm: 40,
  md: 48,
  lg: 56,
} as const;

export const avatarSize = {
  sm: 32,
  md: 40,
  lg: 48,
  xl: 64,
} as const;

/** Book covers are 2:3, width to height. */
export const bookCoverAspectRatio = 2 / 3;

/** Book cover widths; the height follows `bookCoverAspectRatio`. */
export const bookCoverWidth = {
  "2xs": 22, // beside a line of text
  xs: 40, // search results
  sm: 56, // library list
  md: 72, // shelves
  lg: 90, // home hero
  xl: 100, // book details
  "2xl": 120, // book form
} as const;

export const borderWidth = {
  hairline: StyleSheet.hairlineWidth,
  medium: 2,
  thick: 3,
} as const;

export const dotSize = {
  sm: 8,
  md: 12,
} as const;

/** Rows in lists and sheets. */
export const rowHeight = {
  sm: 44,
  md: 48,
} as const;

export const headerHeight = 56;

/** Content cards: notes, the reading hero, settings groups. */
export const card = {
  radius: radius.lg,
  padding: spacing.base,
  paddingCompact: spacing.md,
} as const;

export const tabBar = {
  height: 60,
  padding: 6,
  radius: radius["3xl"],
  /** Distance from the screen edges. */
  inset: spacing.lg,
  /** Smallest gap to the bottom edge, used when there is no safe-area inset. */
  minBottom: spacing.md,
} as const;
/** The highlight and tabs sit inside the bar's padding, so their corners follow it. */
export const tabBarInnerRadius = tabBar.radius - tabBar.padding;

export const sheet = {
  handleWidth: 36,
  handleHeight: 4,
  /** Fills any gap under a sheet while the keyboard moves. */
  skirtHeight: 200,
} as const;

export const dialogMaxWidth = 340;
export const swatchSize = 40;
export const logoSize = 128;
export const progressTrackHeight = 6;

/** Tallest a note card's photo is drawn: short beside words, taller when the photo is the note. */
export const notePhoto = { withText: 120, alone: 220 } as const;
/** Shape of a photo whose own size is unknown, and of photos in the editor. */
export const photoAspectRatio = 4 / 3;
export const noteEditor = {
  bodyMinHeight: 200,
  pageInputMinWidth: 36,
} as const;

export const scanGuide = {
  width: "75%",
  height: 140,
} as const;

/** Library grid: three tiles a row. */
export const libraryGrid = {
  tileWidth: "31%",
  gap: "3.5%",
} as const;

/** Home's note cards fill this share of the screen so the next one peeks in. */
export const noteCardPeek = 0.85;
