import { asc, eq, inArray } from "drizzle-orm";
import { randomUUID } from "expo-crypto";

import type { CreateNoteAudioDTO, NoteAudio } from "@/domain/entities/note_audio";
import type { NoteAudioRepository } from "@/domain/repositories/note-audio.repository";

import { getDatabase } from "../db";
import { noteAudio } from "../schema/note-audio";

export class SQLiteNoteAudioRepository implements NoteAudioRepository {
  private readonly db = getDatabase();

  async create(data: CreateNoteAudioDTO): Promise<NoteAudio> {
    const clip: NoteAudio = { id: randomUUID(), position: 0, createdAt: new Date(), ...data };
    await this.db.insert(noteAudio).values(clip);
    return clip;
  }

  findByNoteId(noteId: string): Promise<NoteAudio[]> {
    return this.findByNoteIds([noteId]);
  }

  async findByNoteIds(noteIds: string[]): Promise<NoteAudio[]> {
    if (noteIds.length === 0) return [];
    return this.db
      .select()
      .from(noteAudio)
      .where(inArray(noteAudio.noteId, noteIds))
      .orderBy(asc(noteAudio.position), asc(noteAudio.createdAt));
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(noteAudio).where(eq(noteAudio.id, id));
  }
}
