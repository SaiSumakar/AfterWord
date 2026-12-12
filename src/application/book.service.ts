import {
  BOOK_STATUSES,
  type Book,
  type BookStatus,
  type CreateBookDTO,
  type UpdateBookDTO,
} from "@/domain/entities/book";

import type { BookRepository } from "@/domain/repositories/book.repository";
import type { NoteRepository } from "@/domain/repositories/note.repository";
import type { NoteImageRepository } from "@/domain/repositories/note-image.repository";
import type { NoteAudioRepository } from "@/domain/repositories/note-audio.repository";
import type { DeleteImagesResult } from "@/infrastructure/storage/image-storage.types";
import {
  ValidationError,
  NotFoundError,
  ConflictError,
  RepositoryError,
} from "@/application/errors";

interface ImageStorage {
  saveImage(sourceUri: string): Promise<{ fileName: string }>;
  saveRemoteImage(url: string): Promise<{ fileName: string }>;
  deleteImages(fileNames: string[]): Promise<DeleteImagesResult>;
}

// ==========================================
// Book Service
// ==========================================

export class BookService {
  constructor(
    private readonly bookRepository: BookRepository,
    private readonly noteRepository: NoteRepository,
    private readonly noteImageRepository: NoteImageRepository,
    private readonly imageStorage: ImageStorage,
    private readonly noteAudioRepository: NoteAudioRepository,
    private readonly audioStorage: { deleteAudioFiles(fileNames: string[]): Promise<void> },
  ) {}

  // ========================================
  // Private Helpers
  // ========================================

  /**
   * Execute a repository operation and
   * normalize unexpected storage errors.
   */
  private async executeRepository<T>(
    operation: () => Promise<T>,
    action: string,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (
        error instanceof ValidationError ||
        error instanceof NotFoundError ||
        error instanceof ConflictError
      ) {
        throw error;
      }

      throw new RepositoryError(
        `Failed to ${action}.`,
        error,
      );
    }
  }

  /**
   * Copy a newly picked cover (a temporary local URI) into permanent storage
   * and return its file name. A web cover is downloaded; if that fails the
   * link is kept so the book still saves. Anything else is returned unchanged.
   */
  private async storeCover(cover: string | null): Promise<string | null> {
    if (cover && /^https:/i.test(cover)) {
      try {
        return (await this.imageStorage.saveRemoteImage(cover)).fileName;
      } catch (error) {
        console.warn("Cover download failed.", error);
        return cover;
      }
    }
    if (!cover || !/^(file|content):/i.test(cover)) return cover;

    const saved = await this.executeRepository(
      () => this.imageStorage.saveImage(cover),
      "save cover image",
    );
    return saved.fileName;
  }

  /** Best effort: a leftover file must not fail an operation that succeeded. */
  private async discardCover(cover: string | null): Promise<void> {
    if (!cover || cover.includes(":")) return;

    try {
      await this.imageStorage.deleteImages([cover]);
    } catch (error) {
      console.warn("Cover cleanup failed.", error);
    }
  }

  /**
   * Validate a book ID.
   */
  private validateId(id: string): void {
    if (typeof id !== "string" || !id.trim()) {
      throw new ValidationError("Invalid book ID.");
    }
  }

  /**
   * Normalize and validate title.
   */
  private normalizeTitle(title: string): string {
    if (typeof title !== "string") {
      throw new ValidationError("Book title must be a string.");
    }

    const normalized = title.trim();

    if (!normalized) {
      throw new ValidationError("Book title is required.");
    }

    return normalized;
  }

  /**
   * Normalize authors.
   * Removes empty and duplicate author names.
   */
  private normalizeAuthors(authors: string[]): string[] {
    if (!Array.isArray(authors)) {
      throw new ValidationError("Authors must be an array.");
    }

    const normalized = authors.map((author) => {
      if (typeof author !== "string") {
        throw new ValidationError(
          "Author names must be strings.",
        );
      }

      return author.trim();
    });

    return [
      ...new Map(
        normalized
          .filter(Boolean)
          .map((author) => [author.toLowerCase(), author]),
      ).values(),
    ];
  }

  /**
   * Normalize ISBN.
   * Removes spaces and hyphens.
   *
   * The current database schema accepts
   * exactly 10 or 13 numeric digits.
   */
  private normalizeISBN(
    isbn?: string | null,
  ): string | null {
    if (isbn === undefined || isbn === null) {
      return null;
    }

    if (typeof isbn !== "string") {
      throw new ValidationError("ISBN must be a string.");
    }

    const normalized = isbn.replace(/[\s-]/g, "");

    if (!normalized) {
      return null;
    }

    if (!/^(\d{10}|\d{13})$/.test(normalized)) {
      throw new ValidationError(
        "ISBN must contain exactly 10 or 13 digits.",
      );
    }

    return normalized;
  }

  /**
   * Normalize optional text fields.
   */
  private normalizeOptionalText(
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
   * Validate page counts.
   */
  private validatePageCount(
    totalPages: number | null,
    currentPage: number,
  ): void {
    if (
      totalPages !== null &&
      (!Number.isInteger(totalPages) || totalPages < 0)
    ) {
      throw new ValidationError(
        "Total pages must be a non-negative integer.",
      );
    }

    if (
      !Number.isInteger(currentPage) ||
      currentPage < 0
    ) {
      throw new ValidationError(
        "Current page must be a non-negative integer.",
      );
    }

    if (
      totalPages !== null &&
      currentPage > totalPages
    ) {
      throw new ValidationError(
        "Current page cannot exceed total pages.",
      );
    }
  }

  /**
   * Validate reading status.
   */
  private validateStatus(status: BookStatus): void {
    if (!BOOK_STATUSES.includes(status)) {
      throw new ValidationError(
        "Invalid book reading status.",
      );
    }
  }

  /**
   * Check whether an ISBN is already assigned
   * to another book.
   */
  private async ensureISBNAvailable(
    isbn: string | null,
    excludeBookId?: string,
  ): Promise<void> {
    if (!isbn) return;

    const existing = await this.executeRepository(
      () => this.bookRepository.findByISBN(isbn),
      "check ISBN availability",
    );

    if (existing && existing.id !== excludeBookId) {
      throw new ConflictError(
        "A book with this ISBN already exists.",
      );
    }
  }

  // ========================================
  // Create Book
  // ========================================

  async createBook(data: CreateBookDTO): Promise<Book> {
    if (!data || typeof data !== "object") {
      throw new ValidationError("Invalid book data.");
    }

    // Normalize input
    const normalizedData: CreateBookDTO = {
      title: this.normalizeTitle(data.title),

      authors: this.normalizeAuthors(data.authors),

      isbn: this.normalizeISBN(data.isbn),

      language: this.normalizeOptionalText(
        data.language,
        "Language",
      ),

      totalPages: data.totalPages ?? null,

      currentPage: data.currentPage ?? 0,

      coverImageUri: this.normalizeOptionalText(
        data.coverImageUri,
        "Cover image URI",
      ),

      status: data.status ?? "WANT_TO_READ",
    };

    // Validate business rules
    this.validatePageCount(
      normalizedData.totalPages!,
      normalizedData.currentPage!,
    );

    this.validateStatus(normalizedData.status!);

    // Check ISBN uniqueness
    await this.ensureISBNAvailable(normalizedData.isbn!);

    // Persist book
    const cover = await this.storeCover(normalizedData.coverImageUri!);

    try {
      return await this.executeRepository(
        () => this.bookRepository.create({ ...normalizedData, coverImageUri: cover }),
        "create book",
      );
    } catch (error) {
      await this.discardCover(cover);
      throw error;
    }
  }

  // ========================================
  // Get Book By ID
  // ========================================

  async getBookById(id: string): Promise<Book> {
    this.validateId(id);

    const book = await this.executeRepository(
      () => this.bookRepository.findById(id.trim()),
      "retrieve book",
    );

    if (!book) {
      throw new NotFoundError(
        `Book with ID "${id}" was not found.`,
      );
    }

    return book;
  }

  // ========================================
  // Get All Books
  // ========================================

  async getAllBooks(): Promise<Book[]> {
    return this.executeRepository(
      () => this.bookRepository.findAll(),
      "retrieve books",
    );
  }

  // ========================================
  // Update Book
  // ========================================

  async updateBook(data: UpdateBookDTO): Promise<Book> {
    if (!data || typeof data !== "object") {
      throw new ValidationError("Invalid update data.");
    }

    this.validateId(data.id);

    const id = data.id.trim();

    // Make sure the book exists
    const existingBook = await this.getBookById(id);

    const updates: Partial<Omit<UpdateBookDTO, "id">> = {};

    // Normalize only supplied fields

    if (data.title !== undefined) {
      updates.title = this.normalizeTitle(data.title);
    }

    if (data.authors !== undefined) {
      updates.authors = this.normalizeAuthors(data.authors);
    }

    if (data.isbn !== undefined) {
      updates.isbn = this.normalizeISBN(data.isbn);
    }

    if (data.language !== undefined) {
      updates.language = this.normalizeOptionalText(
        data.language,
        "Language",
      );
    }

    if (data.totalPages !== undefined) {
      updates.totalPages = data.totalPages;
    }

    if (data.currentPage !== undefined) {
      updates.currentPage = data.currentPage;
    }

    if (data.coverImageUri !== undefined) {
      updates.coverImageUri = this.normalizeOptionalText(
        data.coverImageUri,
        "Cover image URI",
      );
    }

    if (data.status !== undefined) {
      this.validateStatus(data.status);
      updates.status = data.status;
    }

    // Nothing to update
    if (Object.keys(updates).length === 0) {
      return existingBook;
    }

    // Validate combined page values
    // (updated values + existing values)

    this.validatePageCount(
      updates.totalPages !== undefined
        ? updates.totalPages
        : existingBook.totalPages,

      updates.currentPage !== undefined
        ? updates.currentPage
        : existingBook.currentPage,
    );

    // Check ISBN uniqueness if ISBN changed
    if (
      updates.isbn !== undefined &&
      updates.isbn !== existingBook.isbn
    ) {
      await this.ensureISBNAvailable(
        updates.isbn,
        id,
      );
    }

    // Persist changes
    const coverChanged =
      updates.coverImageUri !== undefined &&
      updates.coverImageUri !== existingBook.coverImageUri;
    if (coverChanged) {
      updates.coverImageUri = await this.storeCover(updates.coverImageUri!);
    }

    let updatedBook: Book | null;
    try {
      updatedBook = await this.executeRepository(
        () =>
          this.bookRepository.update({
            id,
            ...updates,
          }),
        "update book",
      );

      if (!updatedBook) {
        throw new NotFoundError(
          `Book with ID "${id}" was not found.`,
        );
      }
    } catch (error) {
      if (coverChanged) await this.discardCover(updates.coverImageUri!);
      throw error;
    }

    if (coverChanged) await this.discardCover(existingBook.coverImageUri);

    return updatedBook;
  }

  // ========================================
  // Delete Book
  // ========================================

  async deleteBook(id: string): Promise<void> {
    this.validateId(id);
    const bookId = id.trim();

    // Make sure the book exists
    const book = await this.getBookById(bookId);

    const notes = await this.executeRepository(
      () => this.noteRepository.findByBookId(bookId),
      "retrieve book notes",
    );
    const images =
      notes.length === 0
        ? []
        : await this.executeRepository(
            () =>
              this.noteImageRepository.findByNoteIds(
                notes.map(({ id: noteId }) => noteId),
              ),
            "retrieve book note images",
          );
    const fileNames = images.map(({ fileName }) => fileName);
    const audio = await this.executeRepository(
      () => this.noteAudioRepository.findByNoteIds(notes.map(({ id: noteId }) => noteId)),
      "retrieve book note audio",
    );

    // Delete book
    await this.executeRepository(
      () => this.bookRepository.delete(bookId),
      "delete book",
    );

    await this.discardCover(book.coverImageUri);
    await this.audioStorage.deleteAudioFiles(audio.map(({ fileName }) => fileName));

    if (fileNames.length === 0) return;

    const deletionResult = await this.imageStorage.deleteImages(fileNames);
    if (deletionResult.failed.length > 0) {
      const failedFileNames = deletionResult.failed
        .map(({ fileName }) => `"${fileName}"`)
        .join(", ");
      throw new RepositoryError(
        `Book was deleted, but image file cleanup failed for ${deletionResult.failed.length} file(s): ${failedFileNames}.`,
        deletionResult.failed,
      );
    }
  }
}