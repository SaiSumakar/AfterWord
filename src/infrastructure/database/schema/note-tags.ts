import { sqliteTable, text, primaryKey, index } from "drizzle-orm/sqlite-core";

import { notes } from "./notes";
import { tags } from "./tags";

export const noteTags = sqliteTable(
  "note_tags",
  {
    noteId: text("note_id")
      .notNull()
      .references(() => notes.id, { onDelete: "cascade" }),

    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [
    // A note-tag combination must be unique
    primaryKey({ columns: [table.noteId, table.tagId] }),

    // Efficiently retrieve notes associated with a tag
    index("note_tags_tag_id_idx").on(table.tagId),
  ],
);

// Inferred types
export type NoteTag = typeof noteTags.$inferSelect;
export type NewNoteTag = typeof noteTags.$inferInsert;
