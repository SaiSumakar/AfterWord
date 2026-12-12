import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { ValidationError } from "@/application/errors";
import type { SearchService } from "@/application/search.service";
import type { SettingsService } from "@/application/settings.service";
import type { BackupRepository, ImportResult } from "@/domain/repositories/backup.repository";
import { SETTING_KEYS } from "@/domain/settings/setting-keys";
import { unzipTo, zipEntries, zipFiles, zipUncompressedSize } from "@/infrastructure/backup/zip";
import { isImageStorageError } from "@/infrastructure/storage/image-storage.errors";

const BACKUP_JSON = "backup.json";
// Free space kept after unpacking, so the device is never filled to the last byte.
const DISK_BUFFER_BYTES = 50 * 1024 * 1024;

interface BackupImageStorage {
  getImageUri(fileName: string): string;
  imageExists(fileName: string): Promise<boolean>;
  importImage(sourceUri: string, fileName: string): Promise<boolean>;
  deleteImages(fileNames: string[]): Promise<unknown>;
}

interface BackupAudioStorage {
  getAudioUri(fileName: string): string;
  audioExists(fileName: string): Promise<boolean>;
  importAudio(sourceUri: string, fileName: string): Promise<boolean>;
  deleteAudioFiles(fileNames: string[]): Promise<void>;
}

export interface ExportResult {
  /** Photos the database points to but whose files were already gone. */
  missingImages: number;
  /** Voice notes the database points to but whose files were already gone. */
  missingAudio: number;
}

export interface ImportSummary extends ImportResult {
  /** Photos the backup points to but did not contain, or that were not valid images. */
  missingImages: number;
  /** Voice notes the backup points to but did not contain. */
  missingAudio: number;
}

/** A fresh, empty working folder in the cache. Removes what a previous run left. */
function freshDirectory(name: string): Directory {
  const directory = new Directory(Paths.cache, name);
  if (directory.exists) directory.delete();
  directory.create({ intermediates: true });
  return directory;
}

function deleteQuietly(item: File | Directory) {
  try {
    if (item.exists) item.delete();
  } catch {
    // The cache is cleared by the OS anyway.
  }
}

export class BackupService {
  constructor(
    private readonly backupRepository: BackupRepository,
    private readonly imageStorage: BackupImageStorage,
    private readonly audioStorage: BackupAudioStorage,
    private readonly searchService: SearchService,
    private readonly settingsService: SettingsService,
  ) {}

  /**
   * Zips backup.json and every photo, then opens the share sheet.
   * Returns null when sharing is not available on this device.
   */
  async exportBackup(): Promise<ExportResult | null> {
    if (!(await Sharing.isAvailableAsync())) return null;

    const data = await this.backupRepository.dump();

    const imageUris: string[] = [];
    let missingImages = 0;
    for (const name of this.backupRepository.imageFileNames(data)) {
      if (await this.imageStorage.imageExists(name)) imageUris.push(this.imageStorage.getImageUri(name));
      else missingImages += 1;
    }
    // Clip names are UUIDs, so they sit beside the photos in the zip without clashing.
    let missingAudio = 0;
    for (const name of this.backupRepository.audioFileNames(data)) {
      if (await this.audioStorage.audioExists(name)) imageUris.push(this.audioStorage.getAudioUri(name));
      else missingAudio += 1;
    }

    // Kept until the next export: the share target may still be reading the zip after the sheet closes.
    const directory = freshDirectory("backup-export");
    const json = new File(directory, BACKUP_JSON);
    json.write(JSON.stringify(data));

    const date = new Date().toISOString().slice(0, 10);
    const archive = new File(directory, `afterword-backup-${date}.zip`);
    await zipFiles([json.uri, ...imageUris], archive.uri);
    deleteQuietly(json);

    await Sharing.shareAsync(archive.uri, {
      mimeType: "application/zip",
      UTI: "public.zip-archive",
      dialogTitle: "Save your AfterWord backup",
    });

    await this.settingsService.set({
      key: SETTING_KEYS.BACKUP.LAST_BACKUP_AT,
      value: String(Date.now()),
    });
    return { missingImages, missingAudio };
  }

  /**
   * Lets the user pick a backup zip and adds its contents. Nothing already in the app is
   * changed or deleted. Returns null if the user cancels the picker.
   */
  async importBackup(): Promise<ImportSummary | null> {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ["application/zip", "application/x-zip-compressed", "application/octet-stream"],
      copyToCacheDirectory: true,
    });
    if (picked.canceled) return null;

    const archive = new File(picked.assets[0].uri);
    const directory = freshDirectory("backup-import");
    try {
      return await this.importArchive(archive, directory);
    } finally {
      deleteQuietly(directory);
      deleteQuietly(archive);
    }
  }

  private async importArchive(archive: File, directory: Directory): Promise<ImportSummary> {
    // Check the contents before unpacking: only backup.json and plain file names at the root.
    const entries = await zipEntries(archive.uri);
    const safeName = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;
    const valid =
      entries.some((e) => e.path === BACKUP_JSON) &&
      entries.every((e) => !e.isDirectory && !e.isEncrypted && safeName.test(e.path) && !e.path.includes(".."));
    if (!valid) throw new ValidationError("This file is not an AfterWord backup.");

    const size = await zipUncompressedSize(archive.uri);
    if (size + DISK_BUFFER_BYTES > Paths.availableDiskSpace) {
      throw new ValidationError("Not enough free space on this device to import this backup.");
    }

    await unzipTo(archive.uri, directory.uri);

    let json: unknown;
    try {
      json = JSON.parse(await new File(directory, BACKUP_JSON).text());
    } catch {
      throw new ValidationError("This backup file is damaged.");
    }
    const data = this.backupRepository.parse(json);

    // Photos first: if saving the rows fails, the new photos are removed again.
    const added: string[] = [];
    const addedAudio: string[] = [];
    let missingImages = 0;
    let missingAudio = 0;
    let result: ImportResult;
    try {
      for (const name of this.backupRepository.imageFileNames(data)) {
        try {
          if (await this.imageStorage.importImage(new File(directory, name).uri, name)) added.push(name);
        } catch (error) {
          // A missing or broken photo loses only that photo; any other failure stops the import.
          if (!isImageStorageError(error) || !["FILE_NOT_FOUND", "UNSUPPORTED_FORMAT"].includes(error.code)) {
            throw error;
          }
          missingImages += 1;
        }
      }
      for (const name of this.backupRepository.audioFileNames(data)) {
        try {
          if (await this.audioStorage.importAudio(new File(directory, name).uri, name)) addedAudio.push(name);
        } catch (error) {
          if (!isImageStorageError(error) || error.code !== "FILE_NOT_FOUND") throw error;
          missingAudio += 1;
        }
      }
      result = await this.backupRepository.restore(data);
    } catch (error) {
      await this.imageStorage.deleteImages(added);
      await this.audioStorage.deleteAudioFiles(addedAudio);
      throw error;
    }

    // The rows are saved; if indexing fails now, it runs again on the next launch.
    await this.searchService.ensureIndex().catch((error: unknown) => {
      console.error("Could not rebuild the search index after import.", error);
    });

    return { ...result, missingImages, missingAudio };
  }
}
