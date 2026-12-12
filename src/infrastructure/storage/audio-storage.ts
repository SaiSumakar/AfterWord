import { randomUUID } from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";

import { ImageStorageError } from "./image-storage.errors";
import { assertValidFileName } from "./image-validation";

/**
 * Voice clip files. Pure file operations, like image storage: the database rows hold `fileName`,
 * and URIs are resolved with `getAudioUri`, since absolute paths can change between iOS updates.
 * Errors reuse ImageStorageError's codes, so backup import treats a missing clip like a missing photo.
 */

const MIME_TYPES: Record<string, string> = { m4a: "audio/mp4", mp4: "audio/mp4", "3gp": "audio/3gpp", webm: "audio/webm" };

export interface SavedAudio {
  fileName: string;
  fileSize: number;
  mimeType: string;
}

const audioDirectory = () => new Directory(Paths.document, "audio");

function ensureAudioDirectory(): Directory {
  const directory = audioDirectory();
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

function fileFor(fileName: string): File {
  assertValidFileName(fileName);
  return new File(audioDirectory(), fileName);
}

/**
 * Copies a recording into permanent storage. The source is copied, not moved, so a failed
 * save keeps the recording for a retry; the recorder writes it to the cache, which the OS clears.
 */
export async function saveAudio(sourceUri: string): Promise<SavedAudio> {
  const source = new File(sourceUri);
  if (!source.exists || source.size === 0) {
    throw new ImageStorageError("FILE_NOT_FOUND", "The recording is missing or empty");
  }
  const extension = source.extension.replace(".", "").toLowerCase() || "m4a";
  const fileName = `${randomUUID()}.${extension}`;
  const destination = new File(ensureAudioDirectory(), fileName);
  try {
    await source.copy(destination);
  } catch (error) {
    throw new ImageStorageError("COPY_FAILED", "Failed to store the recording", error);
  }
  return { fileName, fileSize: destination.size, mimeType: MIME_TYPES[extension] ?? "application/octet-stream" };
}

export function getAudioUri(fileName: string): string {
  return fileFor(fileName).uri;
}

/** True if the file exists and is non-empty. Never throws. */
export async function audioExists(fileName: string): Promise<boolean> {
  try {
    const file = fileFor(fileName);
    return file.exists && file.size > 0;
  } catch {
    return false;
  }
}

/** Idempotent. Returns true if a file was deleted. */
export async function deleteAudio(fileName: string): Promise<boolean> {
  const file = fileFor(fileName);
  if (!file.exists) return false;
  try {
    file.delete();
    return true;
  } catch (error) {
    throw new ImageStorageError("DELETE_FAILED", "Failed to delete the recording", error);
  }
}

/** Deletes many clips. Never throws. */
export async function deleteAudioFiles(fileNames: string[]): Promise<void> {
  await Promise.allSettled(fileNames.map(deleteAudio));
}

/** Moves a clip from an unpacked backup in, keeping its name. Never overwrites; false if it already exists. */
export async function importAudio(sourceUri: string, fileName: string): Promise<boolean> {
  const destination = fileFor(fileName);
  if (destination.exists) return false;
  const source = new File(sourceUri);
  if (!source.exists || source.size === 0) {
    throw new ImageStorageError("FILE_NOT_FOUND", "Recording is missing from the backup");
  }
  ensureAudioDirectory();
  try {
    await source.move(destination);
  } catch (error) {
    throw new ImageStorageError("COPY_FAILED", "Failed to store the imported recording", error);
  }
  return true;
}

// ---------------------------------------------------------------------------
// The recorder's own files
// ---------------------------------------------------------------------------

// Where expo-audio writes a recording by default (Android: Audio, iOS: ExpoAudio), named
// "recording-<uuid>.<ext>". Only files matching both are ever deleted, so nothing else in
// the cache is touched.
const recorderDirectories = () => [new Directory(Paths.cache, "Audio"), new Directory(Paths.cache, "ExpoAudio")];
const sameDirectory = (a: Directory, b: Directory) => a.uri.replace(/\/$/, "") === b.uri.replace(/\/$/, "");

function isRecorderFile(file: File): boolean {
  return file.name.startsWith("recording-") && recorderDirectories().some((d) => sameDirectory(d, file.parentDirectory));
}

/** Deletes a recording the recorder made, once it is saved or discarded. Any other file is left alone. Never throws. */
export function discardRecording(uri: string): void {
  try {
    const file = new File(uri);
    if (isRecorderFile(file) && file.exists) file.delete();
  } catch {
    // Best effort: the next app start clears what is left.
  }
}

/**
 * Deletes every recording the recorder left behind. Call only at app start, before anything can be
 * recording or waiting to be saved: a stored clip lives in the audio directory, never here. Never throws.
 */
export function clearRecordings(): void {
  for (const directory of recorderDirectories()) {
    try {
      if (!directory.exists) continue;
      for (const entry of directory.list()) {
        if (entry instanceof File && entry.name.startsWith("recording-")) entry.delete();
      }
    } catch {
      // Best effort: tried again on the next start.
    }
  }
}
