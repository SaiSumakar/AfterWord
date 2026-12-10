import { Appearance } from "react-native";
import { create } from "zustand";

import { container } from "@/di/container";
import type { LibraryView, ReadingFontSize, Theme } from "@/domain/settings/setting.types";
import { SETTING_KEYS } from "@/domain/settings/setting-keys";
import { noteFontSizes } from "@/theme/typography";

export const THEMES: Theme[] = ["system", "light", "dark"];

const MAX_RECENT_SEARCHES = 8;

/** The stored list, or empty if it is missing or not what we wrote. */
function parseRecentSearches(raw: string | undefined): string[] {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(list)
      ? list.filter((item): item is string => typeof item === "string").slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
}


interface SettingsState {
  theme: Theme;
  fontSize: ReadingFontSize;
  libraryView: LibraryView;
  /** Epoch ms of the last backup export, or null if never. */
  lastBackupAt: number | null;
  /** Newest first. */
  recentSearches: string[];
  load: () => Promise<void>;
  addRecentSearch: (query: string) => Promise<void>;
  clearRecentSearches: () => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
  setFontSize: (fontSize: ReadingFontSize) => Promise<void>;
  setLibraryView: (libraryView: LibraryView) => Promise<void>;
}

// Overrides the colour scheme app-wide, including native headers, alerts and keyboard.
const applyTheme = (theme: Theme) =>
  Appearance.setColorScheme(theme === "system" ? "unspecified" : theme);

const saveRecentSearches = (list: string[]) =>
  container.settingsService.set({ key: SETTING_KEYS.SEARCH.RECENT, value: JSON.stringify(list) });

export const useSettingsStore = create<SettingsState>((set, get) => ({
  theme: "system",
  fontSize: "medium",
  libraryView: "grid",
  lastBackupAt: null,
  recentSearches: [],

  load: async () => {
    const rows = await container.settingsService.getAll();
    const value = (key: string): string | undefined => rows.find((row) => row.key === key)?.value;

    // Stored values are plain strings, so ignore anything unrecognised.
    const theme = THEMES.find((t) => t === value(SETTING_KEYS.APPEARANCE.THEME)) ?? "system";
    const size = value(SETTING_KEYS.READING.FONT_SIZE);
    const fontSize = size && size in noteFontSizes ? (size as ReadingFontSize) : "medium";

    const libraryView = value(SETTING_KEYS.LIBRARY.VIEW) === "list" ? "list" : "grid";

    const backedUp = Number(value(SETTING_KEYS.BACKUP.LAST_BACKUP_AT));
    const lastBackupAt = backedUp > 0 ? backedUp : null;

    applyTheme(theme);
    const recentSearches = parseRecentSearches(value(SETTING_KEYS.SEARCH.RECENT));

    set({ theme, fontSize, libraryView, lastBackupAt, recentSearches });
  },

  addRecentSearch: async (query) => {
    const text = query.trim();
    if (!text) return;
    // The same search typed in another case moves to the top instead of repeating.
    const recentSearches = [
      text,
      ...get().recentSearches.filter((item) => item.toLowerCase() !== text.toLowerCase()),
    ].slice(0, MAX_RECENT_SEARCHES);
    set({ recentSearches });
    await saveRecentSearches(recentSearches);
  },

  clearRecentSearches: async () => {
    set({ recentSearches: [] });
    await saveRecentSearches([]);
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

export const useNoteFontSize = (): number => noteFontSizes[useSettingsStore((s) => s.fontSize)];
