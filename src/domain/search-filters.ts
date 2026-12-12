// No imports: scripts/check-search-filters.mjs runs this file directly in node.

export type SearchShow = "all" | "books" | "notes" | "summaries";
export type SearchSort = "best" | "newest" | "oldest";

export interface SearchFilters {
  show: SearchShow;
  /** One book; the "From <book>" grouping needs a single book. */
  bookId: string | null;
  /** All of them must be on the note. */
  tagIds: string[];
  hasImage: boolean;
  hasQuote: boolean;
  /** Null picks for the user: best match while typing, newest while browsing. */
  sort: SearchSort | null;
}

export const NO_FILTERS: SearchFilters = {
  show: "all",
  bookId: null,
  tagIds: [],
  hasImage: false,
  hasQuote: false,
  sort: null,
};

/** Filters that only notes can meet. Any of them hides the Books results. */
export const hasNoteFilter = (f: SearchFilters) =>
  !!f.bookId || f.tagIds.length > 0 || f.hasImage || f.hasQuote;

/** Anything that narrows the results; with an empty search box this lists what matches. */
export const isFiltered = (f: SearchFilters) => f.show !== "all" || hasNoteFilter(f);

export const showsBooks = (f: SearchFilters) =>
  (f.show === "all" || f.show === "books") && !hasNoteFilter(f);

export const showsNotes = (f: SearchFilters) => f.show !== "books";

/** Best match needs words to rank by, so browsing falls back to newest. */
export function effectiveSort(f: SearchFilters, typing: boolean): SearchSort {
  if (!f.sort) return typing ? "best" : "newest";
  return f.sort === "best" && !typing ? "newest" : f.sort;
}

/** How many removable filters are on (sort is not one). */
export const filterCount = (f: SearchFilters) =>
  (f.show !== "all" ? 1 : 0) + (f.bookId ? 1 : 0) + f.tagIds.length + (f.hasImage ? 1 : 0) + (f.hasQuote ? 1 : 0);
