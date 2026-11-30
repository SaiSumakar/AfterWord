import type { Note, CreateNoteDTO, UpdateNoteDTO } from "../entities/note";

/**
 * Defines the operations available for managing notes.
 *
 * Implementations belong to the infrastructure layer.
 */
export interface NoteRepository {
  /**
   * Create a new note.
   */
  create(data: CreateNoteDTO): Promise<Note>;

  /**
   * Find a note by its ID.
   */
  findById(id: string): Promise<Note | null>;

  /**
   * Retrieve all notes belonging to a book.
   */
  findByBookId(bookId: string): Promise<Note[]>;

  /**
   * Retrieve all notes associated with a tag.
   */
  findByTagId(tagId: string): Promise<Note[]>;

  /**
   * Retrieve all notes.
   */
  findAll(): Promise<Note[]>;

  /**
   * Update an existing note.
   */
  update(data: UpdateNoteDTO): Promise<Note | null>;

  /**
   * Delete a note by its ID.
   */
  delete(id: string): Promise<void>;
}