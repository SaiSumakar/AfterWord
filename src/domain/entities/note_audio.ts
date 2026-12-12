export interface NoteAudio {
  id: string;
  noteId: string;
  fileName: string;
  durationMs: number;
  fileSize: number;
  mimeType: string;
  position: number;
  createdAt: Date;
}

export interface CreateNoteAudioDTO {
  noteId: string;
  fileName: string;
  durationMs: number;
  fileSize: number;
  mimeType: string;
  position?: number;
}

/** A clip just recorded, not yet stored: a file in the cache and its length. */
export interface NewAudioClip {
  uri: string;
  durationMs: number;
}
