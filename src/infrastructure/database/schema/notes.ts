import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  index,
  check,
} from "drizzle-orm/sqlite-core";

import { NOTE_KINDS } from "@/domain/entities/note";

import { books } from "./books";

export const notes = sqliteTable(
  "notes",
  {
    id: text("id").primaryKey(),

    // Book this note belongs to
    bookId: text("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),

    // Optional short title
    title: text("title"),

    // Main note content stored as HTML
    content: text("content"),

    // Optional page number associated with the note
    pageNumber: integer("page_number"),

    // Optional quotation or passage from the book
    referenceText: text("reference_text"),

    // "note" or "summary" (written when a book is finished). Validated by the service:
    // a CHECK here would make drizzle-kit rebuild the table and drop the search triggers.
    kind: text("kind", { enum: NOTE_KINDS })
      .notNull()
      .default("note"),

    // Position of the note in the book details page
    position: integer("position")
      .notNull()
      .default(0),

    createdAt: integer("created_at", {
      mode: "timestamp",
    })
      .notNull()
      .default(sql`(unixepoch())`),

    updatedAt: integer("updated_at", {
      mode: "timestamp",
    })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    // Efficiently retrieve notes belonging to a book
    index("notes_book_id_idx").on(table.bookId),

    // Ensure page numbers are positive when provided
    check(
      "notes_page_number_check",
      sql`${table.pageNumber} IS NULL OR ${table.pageNumber} > 0`,
    ),

    // Position cannot be negative
    check(
      "notes_position_check",
      sql`${table.position} >= 0`,
    ),
  ],
);

// Inferred types
export type NoteRecord = typeof notes.$inferSelect;
export type NewNoteRecord = typeof notes.$inferInsert;
