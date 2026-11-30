import { inArray } from "drizzle-orm";

import type {
  NoteUnitOfWork,
  NoteWriteTransaction,
} from "@/domain/repositories/note-unit-of-work.repository";

import { getDatabase } from "../db";
import { tags } from "../schema/tags";
import { SQLiteNoteImageRepository } from "./sqlite-note-image.repository";
import { SQLiteNoteRepository } from "./sqlite-note.repository";
import { SQLiteNoteTagRepository } from "./sqlite-note-tag.repository";

export class SQLiteNoteUnitOfWork implements NoteUnitOfWork {
  private readonly db = getDatabase();

  async transaction<T>(
    operation: (transaction: NoteWriteTransaction) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (transaction) => {
      const result = await operation({
        notes: new SQLiteNoteRepository(transaction),
        images: new SQLiteNoteImageRepository(transaction),
        noteTags: new SQLiteNoteTagRepository(transaction),
        findExistingTagIds: async (tagIds) => {
          if (tagIds.length === 0) return [];

          const existingTags = await transaction
            .select({ id: tags.id })
            .from(tags)
            .where(inArray(tags.id, tagIds));

          return existingTags.map(({ id }) => id);
        },
      });

      return result;
    });
  }
}
