
import {
  NOTE_KINDS,
  type Note,
  type NoteWithDetails,
  type CreateNoteDTO,
  type CreateNoteWithImagesDTO,
  type UpdateNoteDTO,
  type UpdateNoteWithImagesDTO,
} from "@/domain/entities/note";
import type { NewAudioClip, NoteAudio } from "@/domain/entities/note_audio";
import type { NoteImage } from "@/domain/entities/note_image";
import type { Tag } from "@/domain/entities/tag";

import type { BookRepository } from "@/domain/repositories/book.repository";
import type { NoteRepository } from "@/domain/repositories/note.repository";
import type { NoteAudioRepository } from "@/domain/repositories/note-audio.repository";
import type { NoteImageRepository } from "@/domain/repositories/note-image.repository";
import type { NoteTagRepository } from "@/domain/repositories/note-tag.repository";
import type { TagRepository } from "@/domain/repositories/tag.repository";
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
  getImageUri(fileName: string): string;
  deleteImage(fileName: string): Promise<boolean>;
}

/** Permanent local storage for voice clips. */
export interface AudioStorage {
  saveAudio(sourceUri: string): Promise<{ fileName: string; fileSize: number; mimeType: string }>;
  getAudioUri(fileName: string): string;
  deleteAudioFiles(fileNames: string[]): Promise<void>;
  /** Deletes the recorder's temporary file once its clip is stored. Never throws. */
  discardRecording(uri: string): void;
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
    private readonly noteTagRepository: NoteTagRepository,
    private readonly tagRepository: TagRepository,
    private readonly noteAudioRepository: NoteAudioRepository,
    private readonly audioStorage: AudioStorage,
  ) {}

  // ========================================
  // Private Helpers
  // ========================================

  private toNoteWithDetails(
    note: Note,
    images: NoteImage[],
    tags: Tag[],
    audio: NoteAudio[] = [],
  ): NoteWithDetails {
    return {
      ...note,
      images: images.map((image) => ({
        ...image,
        uri: this.imageStorage.getImageUri(image.fileName),
      })),
      audio: audio.map((clip) => ({ ...clip, uri: this.audioStorage.getAudioUri(clip.fileName) })),
      tags,
    };
  }

  /** Stores clips and their rows. Undoes its own work if any clip fails; returns what it stored. */
  private async attachAudio(noteId: string, clips: NewAudioClip[], firstPosition: number) {
    const saved: { fileName: string; rowId?: string }[] = [];
    try {
      for (const [index, clip] of clips.entries()) {
        if (!Number.isFinite(clip.durationMs) || clip.durationMs < 0) {
          throw new ValidationError("Invalid recording length.");
        }
        const file = await this.executeOperation(() => this.audioStorage.saveAudio(clip.uri), "save recording");
        const entry: { fileName: string; rowId?: string } = { fileName: file.fileName };
        saved.push(entry);
        const row = await this.executeOperation(
          () =>
            this.noteAudioRepository.create({
              noteId,
              ...file,
              durationMs: Math.round(clip.durationMs),
              position: firstPosition + index,
            }),
          "create note recording",
        );
        entry.rowId = row.id;
      }
    } catch (error) {
      await this.detachAudio(saved);
      throw error;
    }
    return saved;
  }

  /** Removes clips `attachAudio` stored. Never throws. */
  private async detachAudio(saved: { fileName: string; rowId?: string }[]): Promise<void> {
    await Promise.allSettled(saved.flatMap(({ rowId }) => (rowId ? [this.noteAudioRepository.delete(rowId)] : [])));
    await this.audioStorage.deleteAudioFiles(saved.map(({ fileName }) => fileName));
  }

  private async getNoteWithDetails(note: Note): Promise<NoteWithDetails> {
    const [images, tagAssociations, audio] = await Promise.all([
      this.executeOperation(
        () => this.noteImageRepository.findByNoteId(note.id),
        "retrieve note images",
      ),
      this.executeOperation(
        () => this.noteTagRepository.findTagsByNoteIds([note.id]),
        "retrieve note tags",
      ),
      this.executeOperation(
        () => this.noteAudioRepository.findByNoteId(note.id),
        "retrieve note recordings",
      ),
    ]);

    return this.toNoteWithDetails(
      note,
      images,
      tagAssociations.map(({ tag }) => tag),
      audio,
    );
  }

  private async getNotesWithDetails(
    notes: Note[],
  ): Promise<NoteWithDetails[]> {
    if (notes.length === 0) {
      return [];
    }

    const noteIds = notes.map(({ id }) => id);
    const [images, tagAssociations, audio] = await Promise.all([
      this.executeOperation(
        () => this.noteImageRepository.findByNoteIds(noteIds),
        "retrieve note images",
      ),
      this.executeOperation(
        () => this.noteTagRepository.findTagsByNoteIds(noteIds),
        "retrieve note tags",
      ),
      this.executeOperation(
        () => this.noteAudioRepository.findByNoteIds(noteIds),
        "retrieve note recordings",
      ),
    ]);
    const audioByNoteId = new Map<string, NoteAudio[]>();
    for (const clip of audio) {
      audioByNoteId.set(clip.noteId, [...(audioByNoteId.get(clip.noteId) ?? []), clip]);
    }
    const imagesByNoteId = new Map<string, NoteImage[]>();
    const tagsByNoteId = new Map<string, Tag[]>();

    for (const image of images) {
      const noteImages = imagesByNoteId.get(image.noteId);
      if (noteImages) {
        noteImages.push(image);
      } else {
        imagesByNoteId.set(image.noteId, [image]);
      }
    }

    for (const { noteId, tag } of tagAssociations) {
      const noteTags = tagsByNoteId.get(noteId);
      if (noteTags) {
        noteTags.push(tag);
      } else {
        tagsByNoteId.set(noteId, [tag]);
      }
    }

    return notes.map((note) =>
      this.toNoteWithDetails(
        note,
        imagesByNoteId.get(note.id) ?? [],
        tagsByNoteId.get(note.id) ?? [],
        audioByNoteId.get(note.id) ?? [],
      ),
    );
  }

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
    id: unknown,
    fieldName = "ID",
  ): asserts id is string {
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
   * `imageCount` counts every attachment: photos and recordings.
   */
  private validateNoteContent(
    title: string | null,
    content: string | null,
    referenceText: string | null,
    imageCount: number,
  ): void {
    const hasTitle = Boolean(title);
    const hasContent = this.hasMeaningfulContent(content);
    const hasReference = Boolean(referenceText);

    if (!hasTitle && !hasContent && !hasReference && imageCount === 0) {
      throw new ValidationError(
        "A note must contain a title, content, reference text, a photo or a recording.",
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

  private async validateTagIds(tagIds: unknown): Promise<string[]> {
    if (!Array.isArray(tagIds)) {
      throw new ValidationError("Tags must be an array.");
    }

    const normalizedTagIds = new Set<string>();
    for (const tagId of tagIds) {
      this.validateId(tagId, "tag ID");
      normalizedTagIds.add(tagId.trim());
    }

    for (const tagId of normalizedTagIds) {
      const tag = await this.executeOperation(
        () => this.tagRepository.getById(tagId),
        "retrieve tag",
      );

      if (!tag) {
        throw new NotFoundError(
          `Tag with ID "${tagId}" was not found.`,
        );
      }
    }

    return Array.from(normalizedTagIds);
  }

  private async syncNoteTags(
    noteId: string,
    tagIds: string[],
  ): Promise<void> {
    const existingAssociations = await this.executeOperation(
      () => this.noteTagRepository.findByNoteId(noteId),
      "retrieve note tags",
    );
    const existingTagIds = new Set(
      existingAssociations.map(({ tagId }) => tagId),
    );
    const requestedTagIds = new Set(tagIds);

    for (const tagId of requestedTagIds) {
      if (existingTagIds.has(tagId)) continue;

      await this.executeOperation(
        () => this.noteTagRepository.create({ noteId, tagId }),
        "associate tag with note",
      );
    }

    for (const tagId of existingTagIds) {
      if (requestedTagIds.has(tagId)) continue;

      await this.executeOperation(
        () => this.noteTagRepository.delete(noteId, tagId),
        "remove tag from note",
      );
    }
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

  async createNote(data: CreateNoteDTO): Promise<NoteWithDetails> {
    return this.createNoteRecord(data, 0);
  }

  /** `imageCount` is the number of photos the caller is about to attach. */
  private async createNoteRecord(
    data: CreateNoteDTO,
    imageCount: number,
  ): Promise<NoteWithDetails> {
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

    const kind = data.kind ?? "note";
    if (!NOTE_KINDS.includes(kind)) {
      throw new ValidationError("Invalid note kind.");
    }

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
      imageCount,
    );

    const tagIds =
      data.tags === undefined
        ? undefined
        : await this.validateTagIds(data.tags);

    // Prepare normalized data
    const normalizedData: CreateNoteDTO = {
      bookId: book.id,
      title,
      content,
      pageNumber,
      referenceText,
      kind,
      position,
    };

    const note = await this.executeOperation(
      () => this.noteRepository.create(normalizedData),
      "create note",
    );

    if (!tagIds || tagIds.length === 0) {
      return this.toNoteWithDetails(note, [], []);
    }

    try {
      for (const tagId of tagIds) {
        await this.executeOperation(
          () => this.noteTagRepository.create({ noteId: note.id, tagId }),
          "associate tag with note",
        );
      }
    } catch (error) {
      try {
        await this.executeOperation(
          () => this.noteRepository.delete(note.id),
          "roll back note creation",
        );
      } catch (cleanupError) {
        throw new RepositoryError(
          "Failed to create note tags and roll back the note.",
          { error, cleanupError },
        );
      }
      throw error;
    }

    return this.getNoteWithDetails(note);
  }

  async createNoteWithImages(
    data: CreateNoteWithImagesDTO,
  ): Promise<NoteWithDetails> {
    if (
      !data ||
      typeof data !== "object" ||
      !Array.isArray(data.imageUris)
    ) {
      throw new ValidationError("Invalid note with images data.");
    }

    const audio = data.audio ?? [];
    const note = await this.createNoteRecord(data.note, data.imageUris.length + audio.length);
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
      await this.attachAudio(note.id, audio, 0);

      const saved = await this.getNoteWithDetails(note);
      // Only once everything is stored: a failed save keeps the recordings for a retry.
      audio.forEach(({ uri }) => this.audioStorage.discardRecording(uri));
      return saved;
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

  async getNoteById(id: string): Promise<NoteWithDetails> {
    const note = await this.getExistingNote(id);
    return this.getNoteWithDetails(note);
  }

  // ========================================
  // Get Notes By Book ID
  // ========================================

  async getNotesByBookId(
    bookId: string,
  ): Promise<NoteWithDetails[]> {
    const book = await this.getExistingBook(bookId);

    const notes = await this.executeOperation(
      () => this.noteRepository.findByBookId(book.id),
      "retrieve notes for book",
    );
    return this.getNotesWithDetails(notes);
  }

  async getNotesByTagId(tagId: string): Promise<NoteWithDetails[]> {
    this.validateId(tagId, "tag ID");
    const normalizedTagId = tagId.trim();
    const tag = await this.executeOperation(
      () => this.tagRepository.getById(normalizedTagId),
      "retrieve tag",
    );

    if (!tag) {
      throw new NotFoundError(
        `Tag with ID "${tagId}" was not found.`,
      );
    }

    const notes = await this.executeOperation(
      () => this.noteRepository.findByTagId(tag.id),
      "retrieve notes for tag",
    );
    return this.getNotesWithDetails(notes);
  }

  // ========================================
  // Get All Notes
  // ========================================

  async getAllNotes(): Promise<NoteWithDetails[]> {
    const notes = await this.executeOperation(
      () => this.noteRepository.findAll(),
      "retrieve notes",
    );
    return this.getNotesWithDetails(notes);
  }

  // ========================================
  // Update Note
  // ========================================

  private async prepareNoteUpdate(
    data: UpdateNoteDTO,
    imageCount?: number,
  ): Promise<{
    existingNote: Note;
    updates: UpdateNoteDTO;
    tagIds?: string[];
  }> {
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
      // Without a new image list, the note keeps the photos it already has.
      imageCount ??
        (
          await this.executeOperation(
            () => this.noteImageRepository.findByNoteId(id),
            "retrieve note images",
          )
        ).length +
          (
            await this.executeOperation(
              () => this.noteAudioRepository.findByNoteId(id),
              "retrieve note recordings",
            )
          ).length,
    );

    // Check parent book's page limit
    const book = await this.getExistingBook(
      existingNote.bookId,
    );

    this.validateBookPageLimit(
      pageNumber,
      book.totalPages,
    );

    const tagIds =
      data.tags === undefined
        ? undefined
        : await this.validateTagIds(data.tags);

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

    return { existingNote, updates, tagIds };
  }

  private async persistNoteUpdate(
    existingNote: Note,
    updates: UpdateNoteDTO,
    tagIds?: string[],
  ): Promise<Note> {
    let updatedNote = existingNote;

    if (Object.keys(updates).length > 1) {
      const result = await this.executeOperation(
        () => this.noteRepository.update(updates),
        "update note",
      );

      if (!result) {
        throw new NotFoundError(
          `Note with ID "${updates.id}" was not found.`,
        );
      }

      updatedNote = result;
    }

    if (tagIds !== undefined) {
      await this.syncNoteTags(existingNote.id, tagIds);
    }

    return updatedNote;
  }

  async updateNote(
    data: UpdateNoteDTO,
  ): Promise<NoteWithDetails> {
    const { existingNote, updates, tagIds } =
      await this.prepareNoteUpdate(data);
    const updatedNote = await this.persistNoteUpdate(
      existingNote,
      updates,
      tagIds,
    );
    return this.getNoteWithDetails(updatedNote);
  }

  async updateNoteWithImages(
    data: UpdateNoteWithImagesDTO,
  ): Promise<NoteWithDetails> {
    if (
      !data ||
      typeof data !== "object" ||
      !Array.isArray(data.retainedImageIds) ||
      !Array.isArray(data.imageUris)
    ) {
      throw new ValidationError("Invalid note with images update data.");
    }

    const currentAudio = await this.executeOperation(
      () => this.noteAudioRepository.findByNoteId(data.note?.id?.trim() ?? ""),
      "retrieve note recordings",
    );
    const retainedAudioIds = new Set(data.retainedAudioIds ?? currentAudio.map(({ id }) => id));
    for (const id of retainedAudioIds) {
      if (!currentAudio.some((clip) => clip.id === id)) {
        throw new ValidationError(`Recording with ID "${id}" does not belong to this note.`);
      }
    }
    const newAudio = data.audio ?? [];

    const { existingNote, updates, tagIds } =
      await this.prepareNoteUpdate(
        data.note,
        data.retainedImageIds.length + data.imageUris.length + retainedAudioIds.size + newAudio.length,
      );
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

    // Clips first, so a failed photo below can undo them and leave the note as it was.
    const nextAudioPosition = currentAudio.reduce((highest, clip) => Math.max(highest, clip.position), -1) + 1;
    const addedAudio = await this.attachAudio(existingNote.id, newAudio, nextAudioPosition);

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
      await this.detachAudio(addedAudio);
      throw error;
    }

    const removedAudio = currentAudio.filter(({ id }) => !retainedAudioIds.has(id));
    for (const clip of removedAudio) {
      await this.executeOperation(() => this.noteAudioRepository.delete(clip.id), "delete note recording");
    }
    await this.audioStorage.deleteAudioFiles(removedAudio.map(({ fileName }) => fileName));
    newAudio.forEach(({ uri }) => this.audioStorage.discardRecording(uri));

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

    const updatedNote = await this.persistNoteUpdate(
      existingNote,
      updates,
      tagIds,
    );
    return this.getNoteWithDetails(updatedNote);
  }

  // ========================================
  // Delete Note
  // ========================================

  async deleteNote(id: string): Promise<void> {
    const note = await this.getExistingNote(id);
    const images = await this.executeOperation(
      () => this.noteImageRepository.findByNoteId(note.id),
      "retrieve note images",
    );

    const audio = await this.executeOperation(
      () => this.noteAudioRepository.findByNoteId(note.id),
      "retrieve note recordings",
    );

    await this.executeOperation(
      () => this.noteRepository.delete(note.id),
      "delete note",
    );
    await this.audioStorage.deleteAudioFiles(audio.map(({ fileName }) => fileName));

    if (images.length === 0) return;

    const results = await Promise.allSettled(
      images.map(({ fileName }) =>
        this.executeOperation(
          () => this.imageStorage.deleteImage(fileName),
          "delete note image file",
        ),
      ),
    );
    const failedDeletions = results.flatMap((result, index) =>
      result.status === "rejected"
        ? [{ fileName: images[index].fileName, error: result.reason }]
        : [],
    );

    if (failedDeletions.length > 0) {
      const fileNames = failedDeletions
        .map(({ fileName }) => `"${fileName}"`)
        .join(", ");
      throw new RepositoryError(
        `Note was deleted, but image file cleanup failed for ${failedDeletions.length} file(s): ${fileNames}.`,
        failedDeletions,
      );
    }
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
