import { BookService } from "@/application/book.service";
import { NoteService } from "@/application/note.service";
import { TagService } from "@/application/tag.service";
import { initializeDatabase } from "@/infrastructure/database/db";
import { SQLiteBookRepository } from "@/infrastructure/database/repositories/sqlite-book.repository";
import { SQLiteNoteImageRepository } from "@/infrastructure/database/repositories/sqlite-note-image.repository";
import { SQLiteNoteRepository } from "@/infrastructure/database/repositories/sqlite-note.repository";
import { SQLiteNoteTagRepository } from "@/infrastructure/database/repositories/sqlite-note-tag.repository";
import { SQLiteTagRepository } from "@/infrastructure/database/repositories/sqlite-tag.repository";
import {
  deleteImage,
  deleteImages,
  getImageUri,
  saveImage,
} from "@/infrastructure/storage/image-storage";

interface ServiceInstances {
  bookService: BookService;
  noteService: NoteService;
  tagService: TagService;
}

let services: ServiceInstances | null = null;
let initializationPromise: Promise<void> | null = null;

function getServices(): ServiceInstances {
  if (!services) {
    throw new Error(
      "Container not initialized. Call initializeContainer() first.",
    );
  }

  return services;
}

export const container = {
  get bookService(): BookService {
    return getServices().bookService;
  },
  get noteService(): NoteService {
    return getServices().noteService;
  },
  get tagService(): TagService {
    return getServices().tagService;
  },
};

export async function initializeContainer(): Promise<typeof container> {
  if (!services && !initializationPromise) {
    initializationPromise = initializeDatabase()
      .then(() => {
        const bookRepository = new SQLiteBookRepository();
        const noteRepository = new SQLiteNoteRepository();
        const noteImageRepository = new SQLiteNoteImageRepository();
        const noteTagRepository = new SQLiteNoteTagRepository();
        const tagRepository = new SQLiteTagRepository();

        const imageStorage = {
          saveImage,
          getImageUri,
          deleteImage,
          deleteImages,
        };

        services = {
          bookService: new BookService(
            bookRepository,
            noteRepository,
            noteImageRepository,
            imageStorage,
          ),
          noteService: new NoteService(
            noteRepository,
            bookRepository,
            noteImageRepository,
            imageStorage,
            noteTagRepository,
            tagRepository,
          ),
          tagService: new TagService(tagRepository),
        };
      })
      .catch((error: unknown) => {
        initializationPromise = null;
        throw error;
      });
  }

  await initializationPromise;
  return container;
}