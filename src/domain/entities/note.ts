import type { NoteImage } from "./note_image";
import type { Tag } from "./tag";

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

  // Position of the note in the book details page
  position: number;

  createdAt: Date;
  updatedAt: Date;
}

export type NoteImageWithUri = NoteImage & { uri: string };

export interface NoteWithDetails extends Note {
  images: NoteImageWithUri[];
  tags: Tag[];
}

export interface CreateNoteDTO {
  bookId: string;

  title?: string | null;
  content?: string | null;
  pageNumber?: number | null;
  referenceText?: string | null;

  position?: number;
  tags?: string[];
}

export interface CreateNoteWithImagesDTO {
  note: CreateNoteDTO;
  imageUris: string[];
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
}
