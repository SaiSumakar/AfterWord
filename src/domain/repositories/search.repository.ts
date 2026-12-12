import type { SearchFilters } from "../search-filters";

export interface BookSearchResult {
  id: string;
  title: string;
  authors: string[];
  coverImageUri: string | null;
  /** The title with hits wrapped in [[ and ]]. */
  titleMarked: string;
  /** The authors, comma separated, with hits wrapped in [[ and ]]. */
  authorsMarked: string;
}

export interface NoteSearchResult {
  id: string;
  bookId: string;
  bookTitle: string;
  bookCoverUri: string | null;
  title: string | null;
  pageNumber: number | null;
  /** Matched text; hits are wrapped in [[ and ]]. While browsing, the start of the note, unmarked. */
  snippet: string;
  hasImage: boolean;
  hasQuote: boolean;
  hasVoice: boolean;
}

export interface SearchResults {
  books: BookSearchResult[];
  notes: NoteSearchResult[];
  /** Notes written when a book was finished. */
  summaries: NoteSearchResult[];
}

/**
 * Defines the operations available for searching books and notes.
 *
 * Implementations belong to the infrastructure layer.
 */
export interface SearchRepository {
  /**
   * Search books (title, authors) and notes (title, content, reference text).
   * Summaries come back on their own, not among the notes.
   * With an empty query and any filter set, lists everything the filters match.
   */
  search(query: string, filters: SearchFilters): Promise<SearchResults>;

  /**
   * Build the search index if it has not been built since the last search migration.
   */
  ensureIndex(): Promise<void>;
}