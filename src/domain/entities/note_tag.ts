import type { Tag } from "./tag";

export interface NoteTag {
  noteId: string;
  tagId: string;
}

export interface NoteTagWithTag {
  noteId: string;
  tag: Tag;
}

export interface CreateNoteTagDTO {
  noteId: string;
  tagId: string;
}
