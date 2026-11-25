import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
  check,
} from "drizzle-orm/sqlite-core";
import { BOOK_STATUSES } from "@/domain/entities/book";

// Books table
export const books = sqliteTable(
  "books",
  {
    id: text("id").primaryKey(),

    title: text("title").notNull(),

    // Stored as a JSON array of author names
    authors: text("authors", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),

    // ISBN-10 or ISBN-13
    isbn: text("isbn"),

    language: text("language"),

    totalPages: integer("total_pages"),

    currentPage: integer("current_page")
      .notNull()
      .default(0),

    // Local URI of a manually selected cover image
    coverImageUri: text("cover_image_uri"),

    status: text("status", {
      enum: BOOK_STATUSES,
    })
      .notNull()
      .default("WANT_TO_READ"),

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
    // ISBN must be unique when provided
    uniqueIndex("books_isbn_unique")
      .on(table.isbn)
      .where(sql`${table.isbn} IS NOT NULL`),

    // ISBN must contain exactly 10 or 13 digits
    check(
      "books_isbn_length_check",
      sql`${table.isbn} IS NULL OR (
        length(${table.isbn}) IN (10, 13)
        AND ${table.isbn} NOT GLOB '*[^0-9]*'
      )`,
    ),

    // Book status can be only 1 of these 3
    check(
      "books_status_check",
      sql`${table.status} IN ('WANT_TO_READ', 'CURRENTLY_READING', 'FINISHED')`,
    ),

    // Page counts cannot be negative
    check(
      "books_total_pages_check",
      sql`${table.totalPages} IS NULL OR ${table.totalPages} >= 0`,
    ),

    check(
      "books_current_page_check",
      sql`${table.currentPage} >= 0`,
    ),

    // Current page cannot exceed total pages
    check(
      "books_page_progress_check",
      sql`${table.totalPages} IS NULL OR ${table.currentPage} <= ${table.totalPages}`,
    ),
  ],
);

// Inferred types
export type BookRecord = typeof books.$inferSelect;
export type NewBookRecord = typeof books.$inferInsert;
