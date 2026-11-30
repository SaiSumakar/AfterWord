import type { NoteImageRepository } from "./note-image.repository";
import type { NoteRepository } from "./note.repository";
import type { NoteTagRepository } from "./note-tag.repository";

export interface NoteWriteTransaction {
  notes: NoteRepository;
  images: NoteImageRepository;
  noteTags: NoteTagRepository;
  findExistingTagIds(tagIds: string[]): Promise<string[]>;
}

export interface NoteUnitOfWork {
  transaction<T>(
    operation: (transaction: NoteWriteTransaction) => Promise<T>,
  ): Promise<T>;
}
