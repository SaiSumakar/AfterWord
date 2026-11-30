import type {
  CreateNoteTagDTO,
  NoteTag,
  NoteTagWithTag,
} from "../entities/note_tag";

/**
 * Defines the operations available for managing note-tag associations.
 *
 * Implementations belong to the infrastructure layer.
 */
export interface NoteTagRepository {
  /** Associate a tag with a note. */
  create(data: CreateNoteTagDTO): Promise<NoteTag>;

  /** Retrieve all tags associated with a note. */
  findByNoteId(noteId: string): Promise<NoteTag[]>;

  /** Retrieve tag details associated with multiple notes. */
  findTagsByNoteIds(noteIds: string[]): Promise<NoteTagWithTag[]>;

  /** Retrieve all notes associated with a tag. */
  findByTagId(tagId: string): Promise<NoteTag[]>;

  /** Remove a tag association from a note. */
  delete(noteId: string, tagId: string): Promise<void>;
}
