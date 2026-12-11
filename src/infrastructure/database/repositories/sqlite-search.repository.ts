import { eq, sql } from "drizzle-orm";

import type {
  SearchRepository,
  SearchResults,
} from "@/domain/repositories/search.repository";
import { htmlToText } from "@/shared/utils/html-to-text";
import { rejoinAuthors } from "@/shared/utils/rejoin-authors";

import { getDatabase } from "../db";
import { notes } from "../schema/notes";
import { settings } from "../schema/settings";

const BOOK_LIMIT = 20;
const NOTE_LIMIT = 50;
const INDEX_READY_KEY = "search_index_ready";

type Database = ReturnType<typeof getDatabase>;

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

  async search(input: string): Promise<SearchResults> {
    const query = toFtsQuery(input);
    if (!query) return { books: [], notes: [], summaries: [] };

    const [bookRows, noteRows] = await Promise.all([
      this.db.all<{
        id: string;
        title: string;
        authors: string;
        cover_image_uri: string | null;
        title_marked: string;
        authors_marked: string;
      }>(sql`
        SELECT b.id, b.title, b.authors, b.cover_image_uri,
               highlight(books_fts, 1, '[[', ']]') AS title_marked,
               highlight(books_fts, 2, '[[', ']]') AS authors_marked
        FROM books_fts
        JOIN books b ON b.id = books_fts.book_id
        WHERE books_fts MATCH ${query}
        ORDER BY bm25(books_fts, 0, 10, 5)
        LIMIT ${BOOK_LIMIT}
      `),
      this.db.all<{
        id: string;
        book_id: string;
        book_title: string;
        title: string | null;
        page_number: number | null;
        kind: string;
        snippet: string;
      }>(sql`
        SELECT n.id, n.book_id, b.title AS book_title, n.title, n.page_number, n.kind,
               snippet(notes_fts, -1, '[[', ']]', '…', 16) AS snippet
        FROM notes_fts
        JOIN notes n ON n.id = notes_fts.note_id
        JOIN books b ON b.id = n.book_id
        WHERE notes_fts MATCH ${query}
        -- Summaries first, so the shared limit never crowds them out.
        ORDER BY n.kind = 'summary' DESC, bm25(notes_fts, 0, 10, 5, 1)
        LIMIT ${NOTE_LIMIT}
      `),
    ]);

    const toNote = (r: (typeof noteRows)[number]) => ({
      id: r.id,
      bookId: r.book_id,
      bookTitle: r.book_title,
      title: r.title,
      pageNumber: r.page_number,
      snippet: r.snippet,
    });

    return {
      books: bookRows.map((r) => {
        const authors = JSON.parse(r.authors) as string[];
        return {
          id: r.id,
          title: r.title,
          authors,
          coverImageUri: r.cover_image_uri,
          titleMarked: r.title_marked,
          authorsMarked: rejoinAuthors(r.authors_marked ?? "", authors),
        };
      }),
      notes: noteRows.filter((r) => r.kind !== "summary").map(toNote),
      summaries: noteRows.filter((r) => r.kind === "summary").map(toNote),
    };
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