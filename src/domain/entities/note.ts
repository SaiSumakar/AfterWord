import type { NewAudioClip, NoteAudio } from "./note_audio";
import type { NoteImage } from "./note_image";
import type { Tag } from "./tag";

/** A summary is the note written when a book is finished. */
export const NOTE_KINDS = ["note", "summary"] as const;

export type NoteKind = (typeof NOTE_KINDS)[number];

export interface Note {
  id: string;

  // Book this note belongs to
  bookId: string;

  // Optional short title
  title: string | null;

  // Main note content stored as HTML
  content: string | null;

  // Optional page number associated with the note
  pageNumber: number | null;

  // Optional quotation or passage from the book
  referenceText: string | null;

  kind: NoteKind;

  // Position of the note in the book details page
  position: number;

  createdAt: Date;
  updatedAt: Date;
}

export type NoteImageWithUri = NoteImage & { uri: string };
export type NoteAudioWithUri = NoteAudio & { uri: string };

export interface NoteWithDetails extends Note {
  images: NoteImageWithUri[];
  audio: NoteAudioWithUri[];
  tags: Tag[];
}

export interface CreateNoteDTO {
  bookId: string;

  title?: string | null;
  content?: string | null;
  pageNumber?: number | null;
  referenceText?: string | null;
  kind?: NoteKind;

  position?: number;
  tags?: string[];
}

export interface CreateNoteWithImagesDTO {
  note: CreateNoteDTO;
  imageUris: string[];
  /** Voice clips to attach, in order. */
  audio?: NewAudioClip[];
}

export interface UpdateNoteDTO {
  id: string;

  title?: string | null;
  content?: string | null;
  pageNumber?: number | null;
  referenceText?: string | null;

  position?: number;
  tags?: string[];
}

export interface UpdateNoteWithImagesDTO {
  note: UpdateNoteDTO;
  retainedImageIds: string[];
  imageUris: string[];
  /** Stored clips to keep; left out, every clip is kept. */
  retainedAudioIds?: string[];
  /** New clips to attach. */
  audio?: NewAudioClip[];
}
