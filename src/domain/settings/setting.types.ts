// Appearance

export type Theme = "system" | "light" | "dark";

// Reading

export type ReadingFont =
  | "serif"
  | "sans-serif"
  | "literary";

export type ReadingFontSize =
  | "small"
  | "medium"
  | "large"
  | "extra-large";

export type ReadingLineSpacing =
  | "compact"
  | "normal"
  | "relaxed";

// Library

export type LibrarySortOrder =
  | "recently_added"
  | "recently_updated"
  | "title_asc"
  | "title_desc";

export type LibraryView = "grid" | "list";

// Notes

export type NotesSortOrder =
  | "newest"
  | "oldest"
  | "page_order";


export interface SettingValueMap {
  theme: Theme;

  reading_font: ReadingFont;
  reading_font_size: ReadingFontSize;
  reading_line_spacing: ReadingLineSpacing;

  library_sort_order: LibrarySortOrder;
  library_view: LibraryView;

  notes_sort_order: NotesSortOrder;

  /** JSON array of recent search texts, newest first. */
  recent_searches: string;

  /** Index of the last "book finished" title shown, as a string, so it is not repeated next time. */
  last_finish_title: string;

  /** Epoch milliseconds of the last export, as a string. */
  last_backup_at: string;
}

export type SettingValue<K extends keyof SettingValueMap> =
  SettingValueMap[K];