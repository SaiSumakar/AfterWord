export const SETTING_KEYS = {
  APPEARANCE: {
    THEME: "theme",
  },
  READING: {
    FONT: "reading_font",
    FONT_SIZE: "reading_font_size",
    LINE_SPACING: "reading_line_spacing",
  },
  LIBRARY: {
    SORT_ORDER: "library_sort_order",
    VIEW: "library_view",
  },
  NOTES: {
    SORT_ORDER: "notes_sort_order",
  },
  SEARCH: {
    RECENT: "recent_searches",
  },
  BOOKS: {
    LAST_FINISH_TITLE: "last_finish_title",
  },
  BACKUP: {
    LAST_BACKUP_AT: "last_backup_at",
  },
} as const;

type NestedValue<T> = T[keyof T];

export type SettingKey = NestedValue<{
  [K in keyof typeof SETTING_KEYS]:
    (typeof SETTING_KEYS)[K][keyof (typeof SETTING_KEYS)[K]];
}>;