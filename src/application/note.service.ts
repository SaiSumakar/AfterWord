
import type {
  Note,
  CreateNoteDTO,
  CreateNoteWithImagesDTO,
  UpdateNoteDTO,
  UpdateNoteWithImagesDTO,
} from "@/domain/entities/note";
import type { NoteImage } from "@/domain/entities/note_image";

import type { BookRepository } from "@/domain/repositories/book.repository";
import type { NoteRepository } from "@/domain/repositories/note.repository";
import type { NoteImageRepository } from "@/domain/repositories/note-image.repository";
import type { SavedImage } from "@/infrastructure/storage/image-storage.types";

// TO DO
// 1. create
// 2. update 
// 3. delete
// since notes, tags, and images are connected we need to handle them properly.

import {
  ValidationError,
  NotFoundError,
  RepositoryError,
} from "@/application/errors";

// ==========================================
// Image Storage Contract
// ==========================================

/**
 * Provides access to permanent local image storage.
 *
 * The actual implementation belongs to the infrastructure layer.
 */
export interface ImageStorage {
  saveImage(sourceUri: string): Promise<SavedImage>;
  deleteImage(fileName: string): Promise<boolean>;
}

// ==========================================
// Note Service
// ==========================================

export class NoteService {
  constructor(
    private readonly noteRepository: NoteRepository,
    private readonly bookRepository: BookRepository,
    private readonly noteImageRepository: NoteImageRepository,
    private readonly imageStorage: ImageStorage,
  ) {}

  // ========================================
  // Private Helpers
  // ========================================

  /**
   * Execute a repository or storage operation
   * and normalize unexpected errors.
   */
  private async executeOperation<T>(
    operation: () => Promise<T>,
    action: string,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (
        error instanceof ValidationError ||
        error instanceof NotFoundError
      ) {
        throw error;
      }

      if (error instanceof RepositoryError) {
        throw error;
      }

      throw new RepositoryError(
        `Failed to ${action}.`,
        error,
      );
    }
  }

  /**
   * Validate an ID.
   */
  private validateId(
    id: string,
    fieldName = "ID",
  ): void {
    if (
      typeof id !== "string" ||
      !id.trim()
    ) {
      throw new ValidationError(
        `Invalid ${fieldName}.`,
      );
    }
  }

  /**
   * Normalize optional text fields.
   *
   * Empty strings become null.
   */
  private normalizeText(
    value: string | null | undefined,
    fieldName: string,
  ): string | null {
    if (value === undefined || value === null) {
      return null;
    }

    if (typeof value !== "string") {
      throw new ValidationError(
        `${fieldName} must be a string.`,
      );
    }

    return value.trim() || null;
  }

  /**
   * Normalize HTML content.
   *
   * Preserve HTML formatting while removing
   * unnecessary surrounding whitespace.
   */
  private normalizeContent(
    content: string | null | undefined,
  ): string | null {
    if (content === undefined || content === null) {
      return null;
    }

    if (typeof content !== "string") {
      throw new ValidationError(
        "Note content must be a string.",
      );
    }

    return content.trim() || null;
  }

  /**
   * Determine whether HTML contains meaningful text.
   *
   * Empty paragraphs and whitespace-only HTML
   * should not count as meaningful content.
   */
  private hasMeaningfulContent(
    content: string | null,
  ): boolean {
    if (!content) return false;

    const text = content
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;|&#160;|&#xA0;/gi, "")
      .replace(/&#(?:x0*0*a|0*10);/gi, "")
      .replace(/&(?:zwsp|ZeroWidthSpace);/gi, "")
      .replace(/[\s\u200B\uFEFF]/g, "");

    return text.length > 0;
  }

  /**
   * Validate a page number.
   *
   * Page numbers must be positive integers.
   */
  private validatePageNumber(
    pageNumber: number | null,
  ): void {
    if (pageNumber === null) return;

    if (
      !Number.isInteger(pageNumber) ||
      pageNumber <= 0
    ) {
      throw new ValidationError(
        "Page number must be a positive integer.",
      );
    }
  }

  /**
   * Validate note position.
   *
   * Position must be a non-negative integer.
   */
  private validatePosition(
    position: number,
  ): void {
    if (
      !Number.isInteger(position) ||
      position < 0
    ) {
      throw new ValidationError(
        "Note position must be a non-negative integer.",
      );
    }
  }

  /**
   * Ensure the note has at least one meaningful field.
   */
  private validateNoteContent(
    title: string | null,
    content: string | null,
    referenceText: string | null,
  ): void {
    const hasTitle = Boolean(title);
    const hasContent = this.hasMeaningfulContent(content);
    const hasReference = Boolean(referenceText);

    if (!hasTitle && !hasContent && !hasReference) {
      throw new ValidationError(
        "A note must contain a title, content, or reference text.",
      );
    }
  }

  /**
   * Retrieve a book and ensure it exists.
   */
  private async getExistingBook(bookId: string) {
    this.validateId(bookId, "book ID");

    const book = await this.executeOperation(
      () => this.bookRepository.findById(bookId.trim()),
      "retrieve book",
    );

    if (!book) {
      throw new NotFoundError(
        `Book with ID "${bookId}" was not found.`,
      );
    }

    return book;
  }

  /**
   * Retrieve a note and ensure it exists.
   */
  private async getExistingNote(id: string): Promise<Note> {
    this.validateId(id, "note ID");

    const note = await this.executeOperation(
      () => this.noteRepository.findById(id.trim()),
      "retrieve note",
    );

    if (!note) {
      throw new NotFoundError(
        `Note with ID "${id}" was not found.`,
      );
    }

    return note;
  }

  /**
   * Validate that a note's page number is within
   * the total page count of its parent book.
   *
   * If totalPages is unknown, only positive integer
   * validation is applied.
   */
  private validateBookPageLimit(
    pageNumber: number | null,
    totalPages: number | null,
  ): void {
    if (
      pageNumber !== null &&
      totalPages !== null &&
      pageNumber > totalPages
    ) {
      throw new ValidationError(
        `Page number cannot exceed the book's total pages (${totalPages}).`,
      );
    }
  }

  // ========================================
  // Create Note
  // ========================================

  async createNote(data: CreateNoteDTO): Promise<Note> {
    if (!data || typeof data !== "object") {
      throw new ValidationError(
        "Invalid note data.",
      );
    }

    // Normalize text fields
    const title = this.normalizeText(
      data.title,
      "Title",
    );

    const content = this.normalizeContent(
      data.content,
    );

    const referenceText = this.normalizeText(
      data.referenceText,
      "Reference text",
    );

    // Normalize optional values
    const pageNumber = data.pageNumber ?? null;
    const position = data.position ?? 0;

    // Validate required parent book
    const book = await this.getExistingBook(
      data.bookId,
    );

    // Validate page number and position
    this.validatePageNumber(pageNumber);
    this.validatePosition(position);

    this.validateBookPageLimit(
      pageNumber,
      book.totalPages,
    );

    // Ensure note contains meaningful information
    this.validateNoteContent(
      title,
      content,
      referenceText,
    );

    // Prepare normalized data
    const normalizedData: CreateNoteDTO = {
      bookId: book.id,
      title,
      content,
      pageNumber,
      referenceText,
      position,
    };

    // Persist note
    return this.executeOperation(
      () => this.noteRepository.create(normalizedData),
      "create note",
    );
  }

  async createNoteWithImages(
    data: CreateNoteWithImagesDTO,
  ): Promise<Note> {
    if (
      !data ||
      typeof data !== "object" ||
      !Array.isArray(data.imageUris)
    ) {
      throw new ValidationError("Invalid note with images data.");
    }

    const note = await this.createNote(data.note);
    const savedImages: SavedImage[] = [];

    try {
      for (const [position, imageUri] of data.imageUris.entries()) {
        const savedImage = await this.executeOperation(
          () => this.imageStorage.saveImage(imageUri),
          "save image",
        );
        savedImages.push(savedImage);

        await this.executeOperation(
          () =>
            this.noteImageRepository.create({
              noteId: note.id,
              imageUri: savedImage.uri,
              fileName: savedImage.fileName,
              width: savedImage.width,
              height: savedImage.height,
              fileSize: savedImage.fileSize,
              mimeType: savedImage.mimeType,
              position,
            }),
          "create note image",
        );
      }

      return note;
    } catch (error) {
      await Promise.allSettled([
        ...savedImages.map(({ fileName }) =>
          Promise.resolve().then(() => this.imageStorage.deleteImage(fileName)),
        ),
        Promise.resolve().then(() => this.noteRepository.delete(note.id)),
      ]);
      throw error;
    }
  }

  // ========================================
  // Get Note By ID
  // ========================================

  async getNoteById(id: string): Promise<Note> {
    return this.getExistingNote(id);
  }

  // ========================================
  // Get Notes By Book ID
  // ========================================

  async getNotesByBookId(
    bookId: string,
  ): Promise<Note[]> {
    const book = await this.getExistingBook(bookId);

    return this.executeOperation(
      () => this.noteRepository.findByBookId(book.id),
      "retrieve notes for book",
    );
  }

  // ========================================
  // Get All Notes
  // ========================================

  async getAllNotes(): Promise<Note[]> {
    return this.executeOperation(
      () => this.noteRepository.findAll(),
      "retrieve notes",
    );
  }

  // ========================================
  // Update Note
  // ========================================

  private async prepareNoteUpdate(
    data: UpdateNoteDTO,
  ): Promise<{ existingNote: Note; updates: UpdateNoteDTO }> {
    if (!data || typeof data !== "object") {
      throw new ValidationError(
        "Invalid note update data.",
      );
    }

    this.validateId(data.id, "note ID");

    const id = data.id.trim();

    // Ensure note exists
    const existingNote = await this.getExistingNote(id);

    // Start with existing values.
    // Only overwrite fields explicitly supplied.
    const title =
      data.title !== undefined
        ? this.normalizeText(data.title, "Title")
        : existingNote.title;

    const content =
      data.content !== undefined
        ? this.normalizeContent(data.content)
        : existingNote.content;

    const referenceText =
      data.referenceText !== undefined
        ? this.normalizeText(
            data.referenceText,
            "Reference text",
          )
        : existingNote.referenceText;

    const pageNumber =
      data.pageNumber !== undefined
        ? data.pageNumber
        : existingNote.pageNumber;

    const position =
      data.position !== undefined
        ? data.position
        : existingNote.position;

    // Validate resulting note
    this.validatePageNumber(pageNumber);
    this.validatePosition(position);

    this.validateNoteContent(
      title,
      content,
      referenceText,
    );

    // Check parent book's page limit
    const book = await this.getExistingBook(
      existingNote.bookId,
    );

    this.validateBookPageLimit(
      pageNumber,
      book.totalPages,
    );

    // Build partial update object.
    // Do not overwrite fields that were not supplied.
    const updates: UpdateNoteDTO = {
      id,
    };

    if (data.title !== undefined) {
      updates.title = title;
    }

    if (data.content !== undefined) {
      updates.content = content;
    }

    if (data.referenceText !== undefined) {
      updates.referenceText = referenceText;
    }

    if (data.pageNumber !== undefined) {
      updates.pageNumber = pageNumber;
    }

    if (data.position !== undefined) {
      updates.position = position;
    }

    return { existingNote, updates };
  }

  private async persistNoteUpdate(
    existingNote: Note,
    updates: UpdateNoteDTO,
  ): Promise<Note> {
    if (Object.keys(updates).length === 1) {
      return existingNote;
    }

    const updatedNote = await this.executeOperation(
      () => this.noteRepository.update(updates),
      "update note",
    );

    if (!updatedNote) {
      throw new NotFoundError(
        `Note with ID "${updates.id}" was not found.`,
      );
    }

    return updatedNote;
  }

  async updateNote(
    data: UpdateNoteDTO,
  ): Promise<Note> {
    const { existingNote, updates } = await this.prepareNoteUpdate(data);
    return this.persistNoteUpdate(existingNote, updates);
  }

  async updateNoteWithImages(
    data: UpdateNoteWithImagesDTO,
  ): Promise<Note> {
    if (
      !data ||
      typeof data !== "object" ||
      !Array.isArray(data.retainedImageIds) ||
      !Array.isArray(data.imageUris)
    ) {
      throw new ValidationError("Invalid note with images update data.");
    }

    const { existingNote, updates } = await this.prepareNoteUpdate(data.note);
    const currentImages = await this.executeOperation(
      () => this.noteImageRepository.findByNoteId(existingNote.id),
      "retrieve note images",
    );
    const retainedImageIds = new Set<string>();

    for (const imageId of data.retainedImageIds) {
      this.validateId(imageId, "image ID");
      const normalizedId = imageId.trim();
      if (!currentImages.some((image) => image.id === normalizedId)) {
        throw new ValidationError(
          `Image with ID "${imageId}" does not belong to this note.`,
        );
      }
      retainedImageIds.add(normalizedId);
    }

    const nextPosition =
      currentImages.reduce(
        (highest, image) => Math.max(highest, image.position),
        -1,
      ) + 1;
    const createdImages: { savedImage: SavedImage; row?: NoteImage }[] = [];

    try {
      for (const [index, imageUri] of data.imageUris.entries()) {
        const savedImage = await this.executeOperation(
          () => this.imageStorage.saveImage(imageUri),
          "save image",
        );
        const createdImage: { savedImage: SavedImage; row?: NoteImage } = {
          savedImage,
        };
        createdImages.push(createdImage);

        createdImage.row = await this.executeOperation(
          () =>
            this.noteImageRepository.create({
              noteId: existingNote.id,
              imageUri: savedImage.uri,
              fileName: savedImage.fileName,
              width: savedImage.width,
              height: savedImage.height,
              fileSize: savedImage.fileSize,
              mimeType: savedImage.mimeType,
              position: nextPosition + index,
            }),
          "create note image",
        );
      }
    } catch (error) {
      await Promise.allSettled(
        createdImages.map(async ({ savedImage, row }) => {
          if (row) {
            await this.noteImageRepository.delete(row.id);
          }
          await this.imageStorage.deleteImage(savedImage.fileName);
        }),
      );
      throw error;
    }

    for (const image of currentImages) {
      if (retainedImageIds.has(image.id)) continue;

      await this.executeOperation(
        () => this.noteImageRepository.delete(image.id),
        "delete note image",
      );
      await this.executeOperation(
        () => this.imageStorage.deleteImage(image.fileName),
        "delete note image file",
      );
    }

    return this.persistNoteUpdate(existingNote, updates);
  }

  // ========================================
  // Delete Note
  // ========================================

  // async deleteNote(id: string): Promise<void> {
  //   this.validateId(id, "note ID");

  //   const noteId = id.trim();

  //   // 1. Ensure note exists
  //   await this.getExistingNote(noteId);

  //   // 2. Retrieve associated images before deleting
  //   // the note because their database records will
  //   // be removed by ON DELETE CASCADE.
  //   const images = await this.executeOperation(
  //     () => this.noteImageRepository.findByNoteId(noteId),
  //     "retrieve note images",
  //   );

  //   // 3. Delete the note.
  //   //
  //   // SQLite ON DELETE CASCADE automatically removes:
  //   // - note_images records
  //   // - note_tags associations
  //   //
  //   // Actual tag records are preserved.
  //   await this.executeOperation(
  //     () => this.noteRepository.delete(noteId),
  //     "delete note",
  //   );

  //   // 4. Delete physical image files.
  //   //
  //   // Attempt every deletion, even if one fails.
  //   // This prevents one problematic file from
  //   // stopping cleanup of the remaining files.
  //   const results = await Promise.allSettled(
  //     images.map((image) =>
  //       this.imageStorage.delete(image.imageUri),
  //     ),
  //   );

  //   const failedDeletions = results
  //     .map((result, index) => ({
  //       result,
  //       image: images[index],
  //     }))
  //     .filter(
  //       (
  //         item,
  //       ): item is {
  //         result: PromiseRejectedResult;
  //         image: (typeof images)[number];
  //       } => item.result.status === "rejected",
  //     );

  //   // 5. Report cleanup failures.
  //   //
  //   // The note and its database associations
  //   // have already been deleted at this point.
  //   if (failedDeletions.length > 0) {
  //     throw new RepositoryError(
  //       `Note was deleted, but ${failedDeletions.length} image file(s) could not be removed.`,
  //       new AggregateError(
  //         failedDeletions.map(
  //           (item) => item.result.reason,
  //         ),
  //         "Image file cleanup failed.",
  //       ),
  //     );
  //   }
  // }

  // ========================================
  // Update Note Position
  // ========================================

  async updateNotePosition(
    id: string,
    position: number,
  ): Promise<void> {
    // TODO:
    // 1. Validate note ID.
    // 2. Validate non-negative position.
    // 3. Ensure note exists.
    // 4. Update its position through NoteRepository.
    // 5. Handle repository errors.
    throw new Error(
      "updateNotePosition() is not implemented yet.",
    );
  }

  // ========================================
  // Reorder Notes
  // ========================================

  async reorderNotes(
    bookId: string,
    noteIds: string[],
  ): Promise<void> {
    // TODO:
    // 1. Validate book ID.
    // 2. Validate noteIds array.
    // 3. Ensure book exists.
    // 4. Ensure all supplied notes belong to this book.
    // 5. Ensure there are no duplicate note IDs.
    // 6. Update positions sequentially.
    // 7. Use a database transaction for atomicity.
    // 8. Handle repository errors.
    throw new Error(
      "reorderNotes() is not implemented yet.",
    );
  }
}
