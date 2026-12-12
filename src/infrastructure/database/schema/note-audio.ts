import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { notes } from "./notes";

/** Voice clips recorded on a note. Separate from images so audio can grow its own columns (transcript, waveform). */
export const noteAudio = sqliteTable(
  "note_audio",
  {
    id: text("id").primaryKey(),
    noteId: text("note_id")
      .notNull()
      .references(() => notes.id, { onDelete: "cascade" }),
    // UUID-based file name in the audio directory
    fileName: text("file_name").notNull(),
    durationMs: integer("duration_ms").notNull(),
    fileSize: integer("file_size").notNull(),
    mimeType: text("mime_type").notNull(),
    position: integer("position").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index("note_audio_note_id_idx").on(table.noteId),
    check("note_audio_duration_check", sql`${table.durationMs} >= 0`),
    check("note_audio_file_size_check", sql`${table.fileSize} >= 0`),
    check("note_audio_position_check", sql`${table.position} >= 0`),
  ],
);
