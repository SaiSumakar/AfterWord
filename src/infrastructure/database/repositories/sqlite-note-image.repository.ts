import { randomUUID } from "expo-crypto";
import { asc, desc, eq, inArray } from "drizzle-orm";

import type { NoteImageRepository } from "@/domain/repositories/note-image.repository";
import type {
  CreateNoteImageDTO,
  NoteImage,
  UpdateNoteImageDTO,
} from "@/domain/entities/note_image";

import { getDatabase } from "../db";
import { noteImages } from "../schema/note-images";

export class SQLiteNoteImageRepository implements NoteImageRepository {
  private readonly db = getDatabase();

  async create(data: CreateNoteImageDTO): Promise<NoteImage> {
    const noteImage: NoteImage = {
      id: randomUUID(),
      noteId: data.noteId,
      fileName: data.fileName,
      width: data.width ?? null,
      height: data.height ?? null,
      fileSize: data.fileSize,
      mimeType: data.mimeType,
      position: data.position ?? 0,
      createdAt: new Date(),
    };

    await this.db.insert(noteImages).values(noteImage);

    return noteImage;
  }

  async findById(id: string): Promise<NoteImage | null> {
    const result = await this.db
      .select()
      .from(noteImages)
      .where(eq(noteImages.id, id))
      .limit(1);

    return result[0] ?? null;
  }

  async findByNoteId(noteId: string): Promise<NoteImage[]> {
    return this.db
      .select()
      .from(noteImages)
      .where(eq(noteImages.noteId, noteId))
      .orderBy(asc(noteImages.position), desc(noteImages.createdAt));
  }

  async findByNoteIds(noteIds: string[]): Promise<NoteImage[]> {
    if (noteIds.length === 0) {
      return [];
    }

    return this.db
      .select()
      .from(noteImages)
      .where(inArray(noteImages.noteId, noteIds))
      .orderBy(asc(noteImages.position), desc(noteImages.createdAt));
  }

  async findAll(): Promise<NoteImage[]> {
    return this.db
      .select()
      .from(noteImages)
      .orderBy(desc(noteImages.createdAt));
  }

  async update(data: UpdateNoteImageDTO): Promise<NoteImage | null> {
    const { id, ...updates } = data;

    if (Object.keys(updates).length === 0) {
      return this.findById(id);
    }

    await this.db
      .update(noteImages)
      .set(updates)
      .where(eq(noteImages.id, id));

    return this.findById(id);
  }

  async delete(id: string): Promise<void> {
    await this.db
      .delete(noteImages)
      .where(eq(noteImages.id, id));
  }
}
