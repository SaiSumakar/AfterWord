import { randomUUID } from "expo-crypto";
import { asc, eq, desc } from "drizzle-orm";

import type { NoteRepository } from "@/domain/repositories/note.repository";
import type { Note, CreateNoteDTO, UpdateNoteDTO } from "@/domain/entities/note";

import { getDatabase } from "../db";
import { notes } from "../schema/notes";
import { noteTags } from "../schema/note-tags";

import { indexNote } from "./sqlite-search.repository";

export class SQLiteNoteRepository implements NoteRepository {
  private readonly db = getDatabase();

  async create(data: CreateNoteDTO): Promise<Note> {
    const now = new Date();

    const note: Note = {
      id: randomUUID(),
      bookId: data.bookId,
      title: data.title ?? null,
      content: data.content ?? null,
      pageNumber: data.pageNumber ?? null,
      referenceText: data.referenceText ?? null,
      kind: data.kind ?? "note",
      position: data.position ?? 0,
      createdAt: now,
      updatedAt: now,
    };

    await this.db.insert(notes).values(note);
    await indexNote(this.db, note);

    return note;
  }

  async findById(id: string): Promise<Note | null> {
    const result = await this.db
      .select()
      .from(notes)
      .where(eq(notes.id, id))
      .limit(1);

    return result[0] ?? null;
  }

  async findByBookId(bookId: string): Promise<Note[]> {
    return this.db
      .select()
      .from(notes)
      .where(eq(notes.bookId, bookId))
      .orderBy(notes.position, desc(notes.createdAt));
  }

  async findByTagId(tagId: string): Promise<Note[]> {
    const results = await this.db
      .select({ note: notes })
      .from(notes)
      .innerJoin(noteTags, eq(notes.id, noteTags.noteId))
      .where(eq(noteTags.tagId, tagId))
      .orderBy(asc(notes.position), desc(notes.createdAt));

    return results.map(({ note }) => note);
  }

  async findAll(): Promise<Note[]> {
    return this.db
      .select()
      .from(notes)
      .orderBy(desc(notes.createdAt));
  }

  async update(data: UpdateNoteDTO): Promise<Note | null> {
    const { id, ...updates } = data;

    if (Object.keys(updates).length === 0) {
      return this.findById(id);
    }

    await this.db
      .update(notes)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(notes.id, id));

    const updated = await this.findById(id);

    if (
      updated &&
      ("title" in updates || "content" in updates || "referenceText" in updates)
    ) {
      await indexNote(this.db, updated);
    }

    return this.findById(id);
  }

  async delete(id: string): Promise<void> {
    await this.db
      .delete(notes)
      .where(eq(notes.id, id));
  }
}