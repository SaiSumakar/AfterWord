import type {
  CreateNoteImageDTO,
  NoteImage,
  UpdateNoteImageDTO,
} from "../entities/note_image";

/**
 * Defines the operations available for managing note images.
 *
 * Implementations belong to the infrastructure layer.
 */
export interface NoteImageRepository {
  /** Create a new image for a note. */
  create(data: CreateNoteImageDTO): Promise<NoteImage>;

  /** Find an image by its ID. */
  findById(id: string): Promise<NoteImage | null>;

  /** Retrieve all images belonging to a note. */
  findByNoteId(noteId: string): Promise<NoteImage[]>;

  /**
   * Retrieve images belonging to multiple notes, ordered by note image position.
   */
  findByNoteIds(noteIds: string[]): Promise<NoteImage[]>;

  /** Retrieve all note images. */
  findAll(): Promise<NoteImage[]>;

  /** Update an existing image. */
  update(data: UpdateNoteImageDTO): Promise<NoteImage | null>;

  /** Delete an image by its ID. */
  delete(id: string): Promise<void>;
}
