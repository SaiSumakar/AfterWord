export const lightColors = {
  // Backgrounds
  background: "#FAF9F6",
  surface: "#FFFFFF",
  surfaceSecondary: "#F3F1EC",

  // Text
  textPrimary: "#252521",
  textSecondary: "#6B6A63",
  textTertiary: "#858378",
  textInverse: "#FFFFFF",

  // Accent
  primary: "#667C68",
  primaryHover: "#536A55",
  primaryLight: "#E8EEE7",
  // Accent for text on tinted backgrounds, where `primary` is too light to read.
  primaryText: "#536A55",
  // Behind matched words in search results, like a highlighter pen on a page.
  highlight: "#D9E5D5",

  // Borders
  border: "#E8E6DF",
  borderStrong: "#D5D2C9",

  // Status
  success: "#548263",
  successBackground: "#E8F1EA",

  warning: "#B88A43",
  warningBackground: "#F8F0DF",

  error: "#A84A43",
  errorBackground: "#F8E9E7",

  info: "#6486A2",
  infoBackground: "#EAF0F5",

  // Miscellaneous
  overlay: "rgba(0, 0, 0, 0.4)",
  transparent: "transparent",
} as const;

/**
 * Colours for things drawn over photos and the camera, which look the same in
 * both themes.
 */
export const mediaColors = {
  background: "#000000",
  foreground: "#FFFFFF",
  scrim: "rgba(0, 0, 0, 0.6)",
} as const;

export const darkColors = {
  // Backgrounds
  background: "#191A18",
  surface: "#222420",
  surfaceSecondary: "#2B2D28",

  // Text
  textPrimary: "#F0EFE9",
  textSecondary: "#B0B0A6",
  textTertiary: "#85867D",
  textInverse: "#252521",

  // Accent
  primary: "#91A992",
  primaryHover: "#A6B9A6",
  primaryLight: "#303B31",
  primaryText: "#91A992",
  highlight: "#3D4E3E",

  // Borders
  border: "#363831",
  borderStrong: "#494B43",

  // Status
  success: "#8CB899",
  successBackground: "#29382D",

  warning: "#D5AD69",
  warningBackground: "#3D3425",

  error: "#D98279",
  errorBackground: "#402C2A",

  info: "#8AAAC5",
  infoBackground: "#293641",

  // Miscellaneous
  overlay: "rgba(0, 0, 0, 0.65)",
  transparent: "transparent",
} as const;