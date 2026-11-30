import { and, asc, eq, inArray } from "drizzle-orm";

import type { NoteTagRepository } from "@/domain/repositories/note-tag.repository";
import type {
  CreateNoteTagDTO,
  NoteTag,
  NoteTagWithTag,
} from "@/domain/entities/note_tag";

import { getDatabase } from "../db";
import { noteTags } from "../schema/note-tags";
import { tags } from "../schema/tags";

export class SQLiteNoteTagRepository implements NoteTagRepository {
  private readonly db = getDatabase();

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

  async findTagsByNoteIds(noteIds: string[]): Promise<NoteTagWithTag[]> {
    if (noteIds.length === 0) {
      return [];
    }

    return this.db
      .select({
        noteId: noteTags.noteId,
        tag: tags,
      })
      .from(noteTags)
      .innerJoin(tags, eq(noteTags.tagId, tags.id))
      .where(inArray(noteTags.noteId, noteIds))
      .orderBy(asc(noteTags.noteId), asc(tags.name));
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
