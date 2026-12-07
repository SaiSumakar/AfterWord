import { Appearance } from "react-native";
import { create } from "zustand";

import { container } from "@/di/container";
import type { LibraryView, ReadingFontSize, Theme } from "@/domain/settings/setting.types";
import { SETTING_KEYS } from "@/domain/settings/setting-keys";

export const THEMES: Theme[] = ["system", "light", "dark"];

/** Point size of note text for each setting value. */
export const NOTE_FONT_SIZES: Record<ReadingFontSize, number> = {
  small: 14,
  medium: 16,
  large: 18,
  "extra-large": 20,
};

interface SettingsState {
  theme: Theme;
  fontSize: ReadingFontSize;
  libraryView: LibraryView;
  load: () => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
  setFontSize: (fontSize: ReadingFontSize) => Promise<void>;
  setLibraryView: (libraryView: LibraryView) => Promise<void>;
}

// Overrides the colour scheme app-wide, including native headers, alerts and keyboard.
const applyTheme = (theme: Theme) =>
  Appearance.setColorScheme(theme === "system" ? "unspecified" : theme);

export const useSettingsStore = create<SettingsState>((set) => ({
  theme: "system",
  fontSize: "medium",
  libraryView: "grid",

  load: async () => {
    const rows = await container.settingsService.getAll();
    const value = (key: string): string | undefined => rows.find((row) => row.key === key)?.value;

    // Stored values are plain strings, so ignore anything unrecognised.
    const theme = THEMES.find((t) => t === value(SETTING_KEYS.APPEARANCE.THEME)) ?? "system";
    const size = value(SETTING_KEYS.READING.FONT_SIZE);
    const fontSize = size && size in NOTE_FONT_SIZES ? (size as ReadingFontSize) : "medium";

    const libraryView = value(SETTING_KEYS.LIBRARY.VIEW) === "list" ? "list" : "grid";

    applyTheme(theme);
    set({ theme, fontSize, libraryView });
  },

  setTheme: async (theme) => {
    applyTheme(theme);
    set({ theme });
    await container.settingsService.set({ key: SETTING_KEYS.APPEARANCE.THEME, value: theme });
  },

  setFontSize: async (fontSize) => {
    set({ fontSize });
    await container.settingsService.set({ key: SETTING_KEYS.READING.FONT_SIZE, value: fontSize });
  },

  setLibraryView: async (libraryView) => {
    set({ libraryView });
    await container.settingsService.set({ key: SETTING_KEYS.LIBRARY.VIEW, value: libraryView });
  },
}));

export const useNoteFontSize = () => NOTE_FONT_SIZES[useSettingsStore((s) => s.fontSize)];
