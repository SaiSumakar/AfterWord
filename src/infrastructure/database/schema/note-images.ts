import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  index,
  check,
} from "drizzle-orm/sqlite-core";

import { notes } from "./notes";

export const noteImages = sqliteTable(
  "note_images",
  {
    id: text("id").primaryKey(),

    // Note this image belongs to
    noteId: text("note_id")
      .notNull()
      .references(() => notes.id, { onDelete: "cascade" }),

    // Permanent app-managed local file path
    imageUri: text("image_uri").notNull(),

    // UUID-based generated filename
    fileName: text("file_name").notNull(),

    // Image dimensions in pixels
    width: integer("width"),
    height: integer("height"),

    // Image size in bytes
    fileSize: integer("file_size").notNull(),

    // e.g. image/jpeg, image/png, image/webp
    mimeType: text("mime_type").notNull(),

    // Position of the image within the note
    position: integer("position")
      .notNull()
      .default(0),

    createdAt: integer("created_at", {
      mode: "timestamp",
    })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    // Efficiently retrieve images belonging to a note
    index("note_images_note_id_idx").on(table.noteId),

    // Prevent duplicate file paths
    index("note_images_image_uri_idx").on(table.imageUri),

    // Validate image dimensions
    check(
      "note_images_width_check",
      sql`${table.width} IS NULL OR ${table.width} > 0`,
    ),

    check(
      "note_images_height_check",
      sql`${table.height} IS NULL OR ${table.height} > 0`,
    ),

    // File size cannot be negative
    check(
      "note_images_file_size_check",
      sql`${table.fileSize} >= 0`,
    ),

    // Position cannot be negative
    check(
      "note_images_position_check",
      sql`${table.position} >= 0`,
    ),
  ],
);

// Inferred types
export type NoteImage = typeof noteImages.$inferSelect;
export type NewNoteImage = typeof noteImages.$inferInsert;
