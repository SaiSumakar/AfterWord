import { BackupService } from "@/application/backup.service";
import { BookService } from "@/application/book.service";
import { NoteService } from "@/application/note.service";
import { TagService } from "@/application/tag.service";
import { SearchService } from "@/application/search.service";
import { SettingsService } from "@/application/settings.service";

import { initializeDatabase } from "@/infrastructure/database/db";

import { SQLiteBookRepository } from "@/infrastructure/database/repositories/sqlite-book.repository";
import { SQLiteNoteAudioRepository } from "@/infrastructure/database/repositories/sqlite-note-audio.repository";
import { SQLiteNoteImageRepository } from "@/infrastructure/database/repositories/sqlite-note-image.repository";
import { SQLiteNoteRepository } from "@/infrastructure/database/repositories/sqlite-note.repository";
import { SQLiteNoteTagRepository } from "@/infrastructure/database/repositories/sqlite-note-tag.repository";
import { SQLiteTagRepository } from "@/infrastructure/database/repositories/sqlite-tag.repository";
import { SQLiteSearchRepository } from "@/infrastructure/database/repositories/sqlite-search.repository";
import { SQLiteSettingsRepository } from "@/infrastructure/database/repositories/sqlite-settings.repository";
import { SQLiteBackupRepository } from "@/infrastructure/database/repositories/sqlite-backup.repository";

import {
  deleteImage,
  deleteImages,
  getImageUri,
  imageExists,
  importImage,
  saveImage,
  saveRemoteImage,
} from "@/infrastructure/storage/image-storage";
import {
  audioExists,
  clearRecordings,
  deleteAudioFiles,
  discardRecording,
  getAudioUri,
  importAudio,
  saveAudio,
} from "@/infrastructure/storage/audio-storage";

interface ServiceInstances {
  bookService: BookService;
  noteService: NoteService;
  tagService: TagService;
  searchService: SearchService;
  settingsService: SettingsService;
  backupService: BackupService;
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
  get searchService(): SearchService {
    return getServices().searchService;
  },
  get settingsService(): SettingsService {
    return getServices().settingsService;
  },
  get backupService(): BackupService {
    return getServices().backupService;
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
        const noteAudioRepository = new SQLiteNoteAudioRepository();
        const audioStorage = { saveAudio, getAudioUri, audioExists, importAudio, deleteAudioFiles, discardRecording };
        // Nothing is recording or waiting to be saved yet, so whatever the recorder left is unused.
        clearRecordings();

        const imageStorage = {
          saveImage,
          saveRemoteImage,
          getImageUri,
          deleteImage,
          deleteImages,
        };

        const searchService = new SearchService(new SQLiteSearchRepository());
        const settingsService = new SettingsService(new SQLiteSettingsRepository());

        services = {
          bookService: new BookService(
            bookRepository,
            noteRepository,
            noteImageRepository,
            imageStorage,
            noteAudioRepository,
            audioStorage,
          ),
          noteService: new NoteService(
            noteRepository,
            bookRepository,
            noteImageRepository,
            imageStorage,
            noteTagRepository,
            tagRepository,
            noteAudioRepository,
            audioStorage,
          ),
          tagService: new TagService(tagRepository),
          searchService,
          settingsService,
          backupService: new BackupService(
            new SQLiteBackupRepository(),
            { getImageUri, imageExists, importImage, deleteImages },
            audioStorage,
            searchService,
            settingsService,
          ),
        };

        return services.searchService.ensureIndex().catch((error: unknown) => {
          console.error("Could not build the search index.", error);
        });
      })
      .catch((error: unknown) => {
        initializationPromise = null;
        throw error;
      });
  }

  await initializationPromise;
  return container;
}