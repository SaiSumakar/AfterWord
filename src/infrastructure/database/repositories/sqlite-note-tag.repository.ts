import { and, eq } from "drizzle-orm";

import type { NoteTagRepository } from "@/domain/repositories/note-tag.repository";
import type { CreateNoteTagDTO, NoteTag } from "@/domain/entities/note_tag";

import { getDatabase, type DatabaseExecutor } from "../db";
import { noteTags } from "../schema/note-tags";

export class SQLiteNoteTagRepository implements NoteTagRepository {
  constructor(private readonly db: DatabaseExecutor = getDatabase()) {}

  async create(data: CreateNoteTagDTO): Promise<NoteTag> {
    const result = await this.db
      .insert(noteTags)
      .values(data)
      .returning();

    return result[0];
  }

  async findByNoteId(noteId: string): Promise<NoteTag[]> {
    return this.db
      .select()
      .from(noteTags)
      .where(eq(noteTags.noteId, noteId));
  }

  async findByTagId(tagId: string): Promise<NoteTag[]> {
    return this.db
      .select()
      .from(noteTags)
      .where(eq(noteTags.tagId, tagId));
  }

  async delete(noteId: string, tagId: string): Promise<void> {
    await this.db
      .delete(noteTags)
      .where(and(eq(noteTags.noteId, noteId), eq(noteTags.tagId, tagId)));
  }
}
