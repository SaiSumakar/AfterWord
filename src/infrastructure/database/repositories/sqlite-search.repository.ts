import { eq, sql, type SQL } from "drizzle-orm";

import type {
  SearchRepository,
  SearchResults,
} from "@/domain/repositories/search.repository";
import {
  effectiveSort,
  isFiltered,
  showsBooks,
  showsNotes,
  type SearchFilters,
  type SearchSort,
} from "@/domain/search-filters";
import { htmlToText } from "@/shared/utils/html-to-text";
import { htmlToPlain, splitQuotes } from "@/shared/utils/note-text";
import { rejoinAuthors } from "@/shared/utils/rejoin-authors";

import { getDatabase } from "../db";
import { notes } from "../schema/notes";
import { settings } from "../schema/settings";

const BOOK_LIMIT = 20;
const NOTE_LIMIT = 50;
// shortcut: browsing (filters, no words) caps the list instead of paging; page it if libraries outgrow this.
const BROWSE_LIMIT = 200;
const BROWSE_SNIPPET_CHARS = 180;
// Several quotes share reference_text, split by this; shown as a gap in snippets.
const QUOTE_SEPARATOR_RE = /\u001E/g;
const INDEX_READY_KEY = "search_index_ready";

type Database = ReturnType<typeof getDatabase>;

interface BookRow {
  id: string;
  title: string;
  authors: string;
  cover_image_uri: string | null;
  title_marked: string | null;
  authors_marked: string | null;
}

interface NoteRow {
  id: string;
  book_id: string;
  book_title: string;
  book_cover_uri: string | null;
  title: string | null;
  page_number: number | null;
  kind: string;
  /** Null while browsing; `content` and `reference_text` are filled instead. */
  snippet: string | null;
  content: string | null;
  reference_text: string | null;
  has_image: number;
  has_quote: number;
  has_voice: number;
}

/** The start of a note's own words, else its first quote, else its title. */
function browseSnippet(row: NoteRow): string {
  const text =
    htmlToPlain(row.content).replace(/\s+/g, " ").trim() ||
    splitQuotes(row.reference_text)[0]?.replace(/\s+/g, " ").trim() ||
    row.title ||
    "";
  return text.length > BROWSE_SNIPPET_CHARS ? `${text.slice(0, BROWSE_SNIPPET_CHARS).trimEnd()}…` : text;
}

interface IndexableNote {
  id: string;
  title: string | null;
  content: string | null;
  referenceText: string | null;
}

function insertNoteIndex(db: Database, note: IndexableNote) {
  return db.run(sql`
    INSERT INTO notes_fts(note_id, title, content, reference_text)
    VALUES (${note.id}, ${note.title}, ${htmlToText(note.content)}, ${note.referenceText})
  `);
}

/**
 * Re-index a single note from its HTML content.
 * Call after creating a note or changing its title, content or referenceText.
 * (Deleting is handled by a database trigger.)
 */
export async function indexNote(
  db: Database,
  note: IndexableNote,
): Promise<void> {
  await db.run(sql`DELETE FROM notes_fts WHERE note_id = ${note.id}`);
  await insertNoteIndex(db, note);
}

/**
 * Quotes each token (neutralises FTS syntax) and makes the last one a prefix match.
 */
function toFtsQuery(input: string): string | null {
  const tokens = input
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => t.replace(/"/g, '""'));

  if (tokens.length === 0) return null;

  return tokens
    .map((t, i) => (i === tokens.length - 1 ? `"${t}"*` : `"${t}"`))
    .join(" ");
}

export class SQLiteSearchRepository implements SearchRepository {
  private readonly db = getDatabase();

  async search(input: string, filters: SearchFilters): Promise<SearchResults> {
    const query = toFtsQuery(input);
    const empty: SearchResults = { books: [], notes: [], summaries: [] };
    if (!query && !isFiltered(filters)) return empty;
    const sort = effectiveSort(filters, !!query);

    const [bookRows, noteRows] = await Promise.all([
      showsBooks(filters) ? this.searchBooks(query, sort) : [],
      showsNotes(filters) ? this.searchNotes(query, filters, sort) : [],
    ]);

    const toNote = (r: NoteRow) => ({
      id: r.id,
      bookId: r.book_id,
      bookTitle: r.book_title,
      bookCoverUri: r.book_cover_uri,
      title: r.title,
      pageNumber: r.page_number,
      snippet: (r.snippet ?? browseSnippet(r)).replace(QUOTE_SEPARATOR_RE, "  "),
      hasImage: !!r.has_image,
      hasQuote: !!r.has_quote,
      hasVoice: !!r.has_voice,
    });

    return {
      books: bookRows.map((r) => {
        const authors = JSON.parse(r.authors) as string[];
        return {
          id: r.id,
          title: r.title,
          authors,
          coverImageUri: r.cover_image_uri,
          titleMarked: r.title_marked ?? r.title,
          authorsMarked: r.authors_marked ? rejoinAuthors(r.authors_marked, authors) : authors.join(", "),
        };
      }),
      notes: noteRows.filter((r) => r.kind !== "summary").map(toNote),
      summaries: noteRows.filter((r) => r.kind === "summary").map(toNote),
    };
  }

  private searchBooks(query: string | null, sort: SearchSort) {
    // Browsing (no words) lists every book.
    if (!query) {
      return this.db.all<BookRow>(sql`
        SELECT id, title, authors, cover_image_uri, NULL AS title_marked, NULL AS authors_marked
        FROM books
        ORDER BY created_at ${sort === "oldest" ? sql`ASC` : sql`DESC`}
        LIMIT ${BROWSE_LIMIT}
      `);
    }
    return this.db.all<BookRow>(sql`
      SELECT b.id, b.title, b.authors, b.cover_image_uri,
             highlight(books_fts, 1, '[[', ']]') AS title_marked,
             highlight(books_fts, 2, '[[', ']]') AS authors_marked
      FROM books_fts
      JOIN books b ON b.id = books_fts.book_id
      WHERE books_fts MATCH ${query}
      ORDER BY ${sort === "best" ? sql`bm25(books_fts, 0, 10, 5)` : sql`b.created_at ${sort === "oldest" ? sql`ASC` : sql`DESC`}`}
      LIMIT ${BOOK_LIMIT}
    `);
  }

  private searchNotes(query: string | null, f: SearchFilters, sort: SearchSort) {
    const where: SQL[] = [];
    if (query) where.push(sql`notes_fts MATCH ${query}`);
    if (f.bookId) where.push(sql`n.book_id = ${f.bookId}`);
    for (const tagId of f.tagIds) {
      where.push(sql`EXISTS (SELECT 1 FROM note_tags nt WHERE nt.note_id = n.id AND nt.tag_id = ${tagId})`);
    }
    if (f.hasImage) where.push(sql`EXISTS (SELECT 1 FROM note_images ni WHERE ni.note_id = n.id)`);
    if (f.hasQuote) where.push(sql`COALESCE(n.reference_text, '') <> ''`);
    if (f.show === "notes") where.push(sql`n.kind <> 'summary'`);
    if (f.show === "summaries") where.push(sql`n.kind = 'summary'`);

    const order =
      sort === "best"
        ? // Summaries first, so the shared limit never crowds them out.
          sql`n.kind = 'summary' DESC, bm25(notes_fts, 0, 10, 5, 1)`
        : sql`n.created_at ${sort === "oldest" ? sql`ASC` : sql`DESC`}, n.rowid ${sort === "oldest" ? sql`ASC` : sql`DESC`}`;

    return this.db.all<NoteRow>(sql`
      SELECT n.id, n.book_id, b.title AS book_title, b.cover_image_uri AS book_cover_uri,
             n.title, n.page_number, n.kind,
             ${query ? sql`snippet(notes_fts, -1, '[[', ']]', '…', 16) AS snippet, NULL AS content, NULL AS reference_text` : sql`NULL AS snippet, n.content, n.reference_text`},
             EXISTS (SELECT 1 FROM note_images ni WHERE ni.note_id = n.id) AS has_image,
             COALESCE(n.reference_text, '') <> '' AS has_quote,
             EXISTS (SELECT 1 FROM note_audio na WHERE na.note_id = n.id) AS has_voice
      FROM ${query ? sql`notes_fts JOIN notes n ON n.id = notes_fts.note_id` : sql`notes n`}
      JOIN books b ON b.id = n.book_id
      ${where.length ? sql`WHERE ${sql.join(where, sql` AND `)}` : sql``}
      ORDER BY ${order}
      LIMIT ${query ? NOTE_LIMIT : BROWSE_LIMIT}
    `);
  }

  async ensureIndex(): Promise<void> {
    const ready = await this.db
      .select()
      .from(settings)
      .where(eq(settings.key, INDEX_READY_KEY))
      .limit(1);

    if (ready.length > 0) return;

    await this.db.run(sql`DELETE FROM books_fts`);
    await this.db.run(sql`
      INSERT INTO books_fts(book_id, title, authors)
      SELECT id, title, (SELECT group_concat(value, ' ') FROM json_each(books.authors))
      FROM books
    `);

    await this.db.run(sql`DELETE FROM notes_fts`);
    const rows = await this.db
      .select({
        id: notes.id,
        title: notes.title,
        content: notes.content,
        referenceText: notes.referenceText,
      })
      .from(notes);

    for (const row of rows) {
      await insertNoteIndex(this.db, row);
    }

    // Set last: if anything above fails, the rebuild simply runs again next launch.
    await this.db.insert(settings).values({ key: INDEX_READY_KEY, value: "1" });
  }
}