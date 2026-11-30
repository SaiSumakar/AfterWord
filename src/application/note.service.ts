
import type {
  Note,
  CreateNoteDTO,
  CreateNoteWithImagesDTO,
  UpdateNoteDTO,
  UpdateNoteWithImagesDTO,
} from "@/domain/entities/note";
import type { BookRepository } from "@/domain/repositories/book.repository";
import type { NoteRepository } from "@/domain/repositories/note.repository";
import type {
  NoteUnitOfWork,
  NoteWriteTransaction,
} from "@/domain/repositories/note-unit-of-work.repository";
import type { SavedImage } from "@/infrastructure/storage/image-storage.types";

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
    private readonly noteUnitOfWork: NoteUnitOfWork,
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

  private normalizeTagIds(tagIds: string[] | undefined): string[] | undefined {
    if (tagIds === undefined) return undefined;
    if (!Array.isArray(tagIds)) {
      throw new ValidationError("Tags must be an array of tag IDs.");
    }

    return [...new Set(tagIds.map((tagId) => {
      this.validateId(tagId, "tag ID");
      return tagId.trim();
    }))];
  }

  private async validateTagIds(
    transaction: NoteWriteTransaction,
    tagIds: string[],
  ): Promise<void> {
    const existingIds = new Set(
      await transaction.findExistingTagIds(tagIds),
    );
    const invalidId = tagIds.find((tagId) => !existingIds.has(tagId));

    if (invalidId) {
      throw new ValidationError(`Tag with ID "${invalidId}" was not found.`);
    }
  }

  private async synchronizeTags(
    transaction: NoteWriteTransaction,
    noteId: string,
    tagIds: string[],
  ): Promise<void> {
    const currentTags = await transaction.noteTags.findByNoteId(noteId);
    const desiredIds = new Set(tagIds);
    const currentIds = new Set(currentTags.map(({ tagId }) => tagId));

    for (const tagId of tagIds) {
      if (!currentIds.has(tagId)) {
        await transaction.noteTags.create({ noteId, tagId });
      }
    }

    for (const { tagId } of currentTags) {
      if (!desiredIds.has(tagId)) {
        await transaction.noteTags.delete(noteId, tagId);
      }
    }
  }

  private async saveImages(imageUris: string[]): Promise<SavedImage[]> {
    const savedImages: SavedImage[] = [];

    try {
      for (const imageUri of imageUris) {
        savedImages.push(
          await this.executeOperation(
            () => this.imageStorage.saveImage(imageUri),
            "save image",
          ),
        );
      }
      return savedImages;
    } catch (error) {
      await this.cleanupSavedImages(savedImages, error);
      throw error;
    }
  }

  private async cleanupSavedImages(
    savedImages: SavedImage[],
    operationError: unknown,
  ): Promise<void> {
    const results = await Promise.allSettled(
      savedImages.map(({ fileName }) =>
        Promise.resolve().then(() => this.imageStorage.deleteImage(fileName)),
      ),
    );
    const failures = results.flatMap((result, index) =>
      result.status === "rejected"
        ? [{ fileName: savedImages[index].fileName, error: result.reason }]
        : [],
    );

    if (failures.length > 0) {
      const fileNames = failures.map(({ fileName }) => `"${fileName}"`).join(", ");
      throw new RepositoryError(
        `The database operation failed, and cleanup failed for ${failures.length} newly saved image file(s): ${fileNames}.`,
        { operationError, failures },
      );
    }
  }

  private async deleteImageFiles(fileNames: string[]): Promise<void> {
    const results = await Promise.allSettled(
      fileNames.map((fileName) =>
        Promise.resolve().then(() => this.imageStorage.deleteImage(fileName)),
      ),
    );
    const failures = results.flatMap((result, index) =>
      result.status === "rejected"
        ? [{ fileName: fileNames[index], error: result.reason }]
        : [],
    );

    if (failures.length > 0) {
      const names = failures.map(({ fileName }) => `"${fileName}"`).join(", ");
      throw new RepositoryError(
        `Database changes committed, but image file cleanup failed for ${failures.length} file(s): ${names}.`,
        failures,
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

  private async prepareNoteCreate(data: CreateNoteDTO): Promise<CreateNoteDTO> {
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
    const tags = this.normalizeTagIds(data.tags);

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

    if (tags !== undefined) normalizedData.tags = tags;
    return normalizedData;
  }

  private async persistNewNote(
    data: CreateNoteDTO,
    savedImages: SavedImage[],
  ): Promise<Note> {
    return this.executeOperation(
      () =>
        this.noteUnitOfWork.transaction(async (transaction) => {
          const tagIds = data.tags;
          if (tagIds !== undefined) {
            await this.validateTagIds(transaction, tagIds);
          }

          const note = await transaction.notes.create(data);
          if (tagIds !== undefined) {
            for (const tagId of tagIds) {
              await transaction.noteTags.create({ noteId: note.id, tagId });
            }
          }

          for (const [position, image] of savedImages.entries()) {
            await transaction.images.create({
              noteId: note.id,
              imageUri: image.uri,
              fileName: image.fileName,
              width: image.width,
              height: image.height,
              fileSize: image.fileSize,
              mimeType: image.mimeType,
              position,
            });
          }

          return note;
        }),
      "create note",
    );
  }

  async createNote(data: CreateNoteDTO): Promise<Note> {
    const normalizedData = await this.prepareNoteCreate(data);
    return this.persistNewNote(normalizedData, []);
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

    const normalizedData = await this.prepareNoteCreate(data.note);
    const savedImages = await this.saveImages(data.imageUris);

    try {
      return await this.persistNewNote(normalizedData, savedImages);
    } catch (error) {
      await this.cleanupSavedImages(savedImages, error);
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
    const tags = this.normalizeTagIds(data.tags);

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
    if (tags !== undefined) {
      updates.tags = tags;
    }

    return { existingNote, updates };
  }

  private async persistNoteUpdate(
    existingNote: Note,
    updates: UpdateNoteDTO,
  ): Promise<Note> {
    if (Object.keys(updates).length === 1 && updates.tags === undefined) {
      return existingNote;
    }

    return this.executeOperation(
      () =>
        this.noteUnitOfWork.transaction(async (transaction) => {
          if (updates.tags !== undefined) {
            await this.validateTagIds(transaction, updates.tags);
          }

          const updatedNote = await transaction.notes.update(updates);
          if (!updatedNote) {
            throw new NotFoundError(
              `Note with ID "${updates.id}" was not found.`,
            );
          }

          if (updates.tags !== undefined) {
            await this.synchronizeTags(
              transaction,
              updatedNote.id,
              updates.tags,
            );
          }

          return updatedNote;
        }),
      "update note",
    );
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
    const retainedImageIds = new Set<string>();

    for (const imageId of data.retainedImageIds) {
      this.validateId(imageId, "image ID");
      retainedImageIds.add(imageId.trim());
    }

    const savedImages = await this.saveImages(data.imageUris);
    let removedFileNames: string[] = [];

    let updatedNote: Note;
    try {
      updatedNote = await this.executeOperation(
        () =>
          this.noteUnitOfWork.transaction(async (transaction) => {
            if (updates.tags !== undefined) {
              await this.validateTagIds(transaction, updates.tags);
            }

            const noteInTransaction = await transaction.notes.findById(
              existingNote.id,
            );
            if (!noteInTransaction) {
              throw new NotFoundError(
                `Note with ID "${existingNote.id}" was not found.`,
              );
            }

            const currentImages = await transaction.images.findByNoteId(
              existingNote.id,
            );
            for (const imageId of retainedImageIds) {
              if (!currentImages.some((image) => image.id === imageId)) {
                throw new ValidationError(
                  `Image with ID "${imageId}" does not belong to this note.`,
                );
              }
            }

            const updated = await transaction.notes.update(updates);
            if (!updated) {
              throw new NotFoundError(
                `Note with ID "${existingNote.id}" was not found.`,
              );
            }

            if (updates.tags !== undefined) {
              await this.synchronizeTags(
                transaction,
                updated.id,
                updates.tags,
              );
            }

            const nextPosition =
              currentImages.reduce(
                (highest, image) => Math.max(highest, image.position),
                -1,
              ) + 1;

            for (const [index, image] of savedImages.entries()) {
              await transaction.images.create({
                noteId: existingNote.id,
                imageUri: image.uri,
                fileName: image.fileName,
                width: image.width,
                height: image.height,
                fileSize: image.fileSize,
                mimeType: image.mimeType,
                position: nextPosition + index,
              });
            }

            const removedImages = currentImages.filter(
              (image) => !retainedImageIds.has(image.id),
            );
            for (const image of removedImages) {
              await transaction.images.delete(image.id);
            }
            removedFileNames = removedImages.map(({ fileName }) => fileName);

            return updated;
          }),
        "update note with images",
      );
    } catch (error) {
      await this.cleanupSavedImages(savedImages, error);
      throw error;
    }

    await this.deleteImageFiles(removedFileNames);
    return updatedNote;
  }

  // ========================================
  // Delete Note
  // ========================================

  async deleteNote(id: string): Promise<void> {
    const fileNames = await this.executeOperation(
      () =>
        this.noteUnitOfWork.transaction(async (transaction) => {
          this.validateId(id, "note ID");
          const noteId = id.trim();
          const note = await transaction.notes.findById(noteId);
          if (!note) {
            throw new NotFoundError(
              `Note with ID "${noteId}" was not found.`,
            );
          }

          const images = await transaction.images.findByNoteId(noteId);
          await transaction.notes.delete(noteId);
          return images.map(({ fileName }) => fileName);
        }),
      "delete note",
    );
    await this.deleteImageFiles(fileNames);
  }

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
