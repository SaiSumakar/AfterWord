import type { CreateNoteAudioDTO, NoteAudio } from "../entities/note_audio";

/** Voice clips on notes. Implementations belong to the infrastructure layer. */
export interface NoteAudioRepository {
  create(data: CreateNoteAudioDTO): Promise<NoteAudio>;

  /** A note's clips, in recording order. */
  findByNoteId(noteId: string): Promise<NoteAudio[]>;

  findByNoteIds(noteIds: string[]): Promise<NoteAudio[]>;

  delete(id: string): Promise<void>;
}
