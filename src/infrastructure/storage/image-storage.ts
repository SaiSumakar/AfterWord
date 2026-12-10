import { randomUUID } from 'expo-crypto';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import {
  DEFAULT_ORPHAN_MIN_AGE_MS,
  DISK_SPACE_BUFFER_BYTES,
  DISK_SPACE_MULTIPLIER,
  FORMAT_INFO,
  HEADER_BYTES_TO_READ,
  IMAGES_DIRECTORY_NAME,
} from './image-storage.config';
import {
  ImageStorageError,
  toImageStorageError,
} from './image-storage.errors';
import type {
  CleanupOrphansOptions,
  CleanupOrphansResult,
  DeleteFailure,
  DeleteImagesResult,
  DetectedImageFormat,
  ImageFileInfo,
  ImageFormat,
  SavedImage,
  SaveImageOptions,
} from './image-storage.types';
import {
  assertValidFileName,
  assertValidSourceUri,
  detectImageFormat,
  resolveSaveOptions,
} from './image-validation';

/**
 * Image storage service.
 *
 * Pure file operations: it knows nothing about notes, books or the database.
 * Callers (repositories / application services) own the DB relationships.
 *
 * `fileName` is the stable identifier. Absolute URIs can change between app
 * updates on iOS, so always resolve them with `getImageUri(fileName)`.
 */

const SAVE_FORMAT: Record<ImageFormat, SaveFormat> = {
  jpeg: SaveFormat.JPEG,
  png: SaveFormat.PNG,
  webp: SaveFormat.WEBP,
};

// ---------------------------------------------------------------------------
// Directory helpers
// ---------------------------------------------------------------------------

/** The images directory. Has no side effects (does not create it). */
function getImagesDirectory(): Directory {
  return new Directory(Paths.document, IMAGES_DIRECTORY_NAME);
}

function ensureImagesDirectory(): Directory {
  const directory = getImagesDirectory();
  try {
    if (!directory.exists) {
      directory.create({ intermediates: true, idempotent: true });
    }
  } catch (error) {
    throw toImageStorageError(
      error,
      'FILE_NOT_ACCESSIBLE',
      'Could not create the images directory',
    );
  }
  return directory;
}

function fileFor(fileName: string): File {
  assertValidFileName(fileName);
  try {
    return new File(getImagesDirectory(), fileName);
  } catch (error) {
    throw new ImageStorageError(
      'INVALID_FILE_NAME',
      'File name does not resolve to a file',
      error,
    );
  }
}

// ---------------------------------------------------------------------------
// Quiet cleanup helpers (never throw)
// ---------------------------------------------------------------------------

function deleteQuietly(file: File | undefined): void {
  if (!file) return;
  try {
    if (file.exists) file.delete();
  } catch {
    // Best effort only.
  }
}

function releaseQuietly(items: { release?: () => void }[]): void {
  for (const item of items) {
    try {
      item.release?.();
    } catch {
      // Best effort only.
    }
  }
}

// ---------------------------------------------------------------------------
// Save pipeline steps
// ---------------------------------------------------------------------------

/**
 * Returns a readable local file for the source. `content://` URIs (Android) are
 * copied into the cache first, because their read permission can expire and
 * not every API accepts them.
 */
async function resolveReadableSource(
  sourceUri: string,
  tempFiles: File[],
): Promise<File> {
  let source: File;
  try {
    source = new File(sourceUri);
  } catch (error) {
    throw new ImageStorageError(
      'INVALID_URI',
      'Image URI does not point to a file',
      error,
    );
  }

  if (/^content:\/\//i.test(sourceUri)) {
    const staged = new File(Paths.cache, `${randomUUID()}.src`);
    // Track before copying so a partial copy is still cleaned up.
    tempFiles.push(staged);
    try {
      await source.copy(staged);
    } catch (error) {
      throw toImageStorageError(
        error,
        'FILE_NOT_ACCESSIBLE',
        'Could not read the image from the provided content URI',
      );
    }
    source = staged;
  }

  if (!source.exists) {
    throw new ImageStorageError(
      'FILE_NOT_FOUND',
      'Image file does not exist or is not readable',
    );
  }
  if (source.size === 0) {
    throw new ImageStorageError('FILE_NOT_ACCESSIBLE', 'Image file is empty');
  }
  return source;
}

async function readImageFormat(file: File): Promise<DetectedImageFormat> {
  let bytes: Uint8Array;
  try {
    const handle = file.open(FileMode.ReadOnly);
    try {
      bytes = await handle.readBytes(HEADER_BYTES_TO_READ);
    } finally {
      handle.close();
    }
  } catch (error) {
    throw new ImageStorageError(
      'FILE_NOT_ACCESSIBLE',
      'Could not read the image file',
      error,
    );
  }

  const format = detectImageFormat(bytes);
  if (!format) {
    throw new ImageStorageError(
      'UNSUPPORTED_FORMAT',
      'Unsupported image format. Supported: JPEG, PNG, WebP (HEIC/HEIF is converted to PNG)',
    );
  }
  return format;
}

function assertEnoughDiskSpace(sourceSize: number): void {
  let available: number;
  try {
    available = Paths.availableDiskSpace;
  } catch {
    return; // Can't measure; write errors are still mapped to INSUFFICIENT_STORAGE.
  }
  if (typeof available !== 'number' || !Number.isFinite(available)) return;

  const required = sourceSize * DISK_SPACE_MULTIPLIER + DISK_SPACE_BUFFER_BYTES;
  if (available < required) {
    throw new ImageStorageError(
      'INSUFFICIENT_STORAGE',
      'Not enough storage space to save the image',
    );
  }
}

interface ProcessedImage {
  /** Temporary output in the cache directory. */
  uri: string;
  width: number;
  height: number;
  resized: boolean;
}

/**
 * Resizes (only if larger than `maxDimension`, never upscales) and re-encodes.
 * Re-encoding also applies EXIF orientation and strips EXIF metadata,
 * including GPS location.
 */
async function processImage(
  sourceUri: string,
  outputFormat: ImageFormat,
  maxDimension: number,
  quality: number,
  releasables: { release?: () => void }[],
): Promise<ProcessedImage> {
  try {
    const baseContext = ImageManipulator.manipulate(sourceUri);
    releasables.push(baseContext);
    const baseImage = await baseContext.renderAsync();
    releasables.push(baseImage);

    const needsResize = Math.max(baseImage.width, baseImage.height) > maxDimension;

    let finalImage = baseImage;
    if (needsResize) {
      const resizeContext = ImageManipulator.manipulate(baseImage);
      releasables.push(resizeContext);
      // Giving only one dimension preserves the aspect ratio.
      resizeContext.resize(
        baseImage.width >= baseImage.height
          ? { width: maxDimension }
          : { height: maxDimension },
      );
      finalImage = await resizeContext.renderAsync();
      releasables.push(finalImage);
    }

    const saved = await finalImage.saveAsync({
      format: SAVE_FORMAT[outputFormat],
      compress: quality, // Ignored for PNG (lossless).
    });

    return {
      uri: saved.uri,
      width: saved.width,
      height: saved.height,
      resized: needsResize,
    };
  } catch (error) {
    throw toImageStorageError(error, 'PROCESSING_FAILED', 'Failed to process the image');
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Downloads a web image to the cache, then stores it like any other image. */
export async function saveRemoteImage(url: string): Promise<SavedImage> {
  const temp = new File(Paths.cache, `${randomUUID()}.download`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    await File.downloadFileAsync(url, temp, { signal: controller.signal });
    return await saveImage(temp.uri);
  } finally {
    clearTimeout(timer);
    deleteQuietly(temp);
  }
}

/**
 * Validates, resizes/compresses and permanently stores an image.
 *
 * - Preserves the original format (JPEG, PNG, WebP); HEIC/HEIF becomes PNG.
 * - Accepts local `file://` and `content://` URIs (image picker / camera).
 * - Never leaves a partial file behind: output is built in cache and only
 *   moved into the images directory once complete.
 *
 * Store `fileName` in the database, and resolve URIs with `getImageUri`.
 *
 * @throws ImageStorageError
 */
export async function saveImage(
  sourceUri: string,
  options: SaveImageOptions = {},
): Promise<SavedImage> {
  assertValidSourceUri(sourceUri);
  const { maxDimension, quality } = resolveSaveOptions(options);

  const tempFiles: File[] = [];
  const releasables: { release?: () => void }[] = [];
  let destFile: File | undefined;

  try {
    const source = await resolveReadableSource(sourceUri, tempFiles);
    const detected = await readImageFormat(source);
    assertEnoughDiskSpace(source.size);

    const outputFormat: ImageFormat = detected === 'heif' ? 'png' : detected;
    const { extension, mimeType } = FORMAT_INFO[outputFormat];

    const processed = await processImage(
      source.uri,
      outputFormat,
      maxDimension,
      quality,
      releasables,
    );
    // Separate File objects for tracking vs. moving: `move()` rewrites the
    // moved object's uri, and temp cleanup must never point at the final file.
    const processedTemp = new File(processed.uri);
    tempFiles.push(processedTemp);

    const directory = ensureImagesDirectory();
    const fileName = `${randomUUID()}.${extension}`;
    destFile = new File(directory, fileName);

    // PNG is lossless, so re-encoding an already-optimised PNG can grow it.
    // Keep the original bytes in that case. Only done for PNG so that JPEG and
    // WebP always get their EXIF/GPS metadata stripped by re-encoding.
    const keepOriginalPng =
      detected === 'png' &&
      !processed.resized &&
      source.size > 0 &&
      processedTemp.size >= source.size;

    try {
      if (keepOriginalPng) {
        await source.copy(destFile);
      } else {
        await new File(processed.uri).move(destFile);
      }
    } catch (error) {
      throw toImageStorageError(
        error,
        'COPY_FAILED',
        'Failed to store the processed image',
      );
    }

    if (!destFile.exists || destFile.size === 0) {
      throw new ImageStorageError(
        'COPY_FAILED',
        'Stored image is missing or empty after saving',
      );
    }

    return {
      uri: destFile.uri,
      fileName,
      width: processed.width,
      height: processed.height,
      fileSize: destFile.size,
      mimeType,
    };
  } catch (error) {
    deleteQuietly(destFile);
    throw toImageStorageError(error, 'UNKNOWN', 'Unexpected error while saving the image');
  } finally {
    releaseQuietly(releasables);
    tempFiles.forEach(deleteQuietly);
  }
}

/**
 * Moves an image from an unpacked backup into the images directory, keeping its
 * file name (the database rows point to it). Never overwrites.
 *
 * @returns true if the image was added, false if one with that name already exists.
 * @throws ImageStorageError (INVALID_FILE_NAME, FILE_NOT_FOUND, UNSUPPORTED_FORMAT, COPY_FAILED)
 */
export async function importImage(sourceUri: string, fileName: string): Promise<boolean> {
  const destination = fileFor(fileName);
  if (destination.exists) return false;

  const source = new File(sourceUri);
  if (!source.exists || source.size === 0) {
    throw new ImageStorageError('FILE_NOT_FOUND', 'Image is missing from the backup');
  }
  await readImageFormat(source); // Rejects files that are not images.

  const directory = ensureImagesDirectory();
  try {
    await source.move(new File(directory, fileName));
  } catch (error) {
    throw toImageStorageError(error, 'COPY_FAILED', 'Failed to store the imported image');
  }
  return true;
}

/**
 * Resolves the current URI for a stored image. Synchronous and does no
 * existence check, so it is cheap to call for every item in a list.
 * Use `imageExists` when you need to verify the file.
 *
 * @throws ImageStorageError (INVALID_FILE_NAME)
 */
export function getImageUri(fileName: string): string {
  return fileFor(fileName).uri;
}

/** True if the file exists, is readable and is non-empty. Never throws. */
export async function imageExists(fileName: string): Promise<boolean> {
  try {
    const file = fileFor(fileName);
    return file.exists && file.size > 0;
  } catch {
    return false;
  }
}

/** File details, or null if the image is missing. */
export async function getImageInfo(fileName: string): Promise<ImageFileInfo | null> {
  const file = fileFor(fileName);
  try {
    if (!file.exists) return null;
    return {
      fileName,
      uri: file.uri,
      fileSize: file.size,
      lastModified: file.lastModified,
    };
  } catch (error) {
    throw new ImageStorageError(
      'FILE_NOT_ACCESSIBLE',
      'Could not read image file details',
      error,
    );
  }
}

/**
 * Deletes one image. Idempotent: a file that is already gone is not an error.
 * @returns true if a file was deleted, false if it did not exist.
 * @throws ImageStorageError (DELETE_FAILED, INVALID_FILE_NAME)
 */
export async function deleteImage(fileName: string): Promise<boolean> {
  const file = fileFor(fileName);
  try {
    if (!file.exists) return false;
    file.delete();
    return true;
  } catch (error) {
    throw new ImageStorageError('DELETE_FAILED', 'Failed to delete the image', error);
  }
}

/**
 * Deletes many images (e.g. when a note is deleted). Never throws:
 * one failure does not stop the rest.
 */
export async function deleteImages(fileNames: string[]): Promise<DeleteImagesResult> {
  const result: DeleteImagesResult = { deleted: [], notFound: [], failed: [] };

  for (const fileName of new Set(fileNames)) {
    try {
      const wasDeleted = await deleteImage(fileName);
      (wasDeleted ? result.deleted : result.notFound).push(fileName);
    } catch (error) {
      result.failed.push({
        fileName,
        error: toImageStorageError(error, 'DELETE_FAILED', 'Failed to delete the image'),
      });
    }
  }
  return result;
}

/**
 * Removes files in the images directory that no database row references.
 * Orphans appear when the app crashes between saving a file and inserting its
 * row (or between deleting a row and its file).
 *
 * Callers pass every file name that is still referenced. Files younger than
 * `minAgeMs` are always kept, so an image that was just saved but is not yet
 * in the DB is not deleted.
 *
 * @throws ImageStorageError (INVALID_OPTIONS, FILE_NOT_ACCESSIBLE)
 */
export async function cleanupOrphans(
  referencedFileNames: Iterable<string>,
  options: CleanupOrphansOptions = {},
): Promise<CleanupOrphansResult> {
  const dryRun = options.dryRun ?? false;
  const minAgeMs = options.minAgeMs ?? DEFAULT_ORPHAN_MIN_AGE_MS;
  const referenced = new Set(referencedFileNames);

  if (referenced.size === 0 && !options.allowEmptyReferences) {
    throw new ImageStorageError(
      'INVALID_OPTIONS',
      'Refusing to clean up with an empty reference list. Pass allowEmptyReferences: true if intended.',
    );
  }

  const result: CleanupOrphansResult = {
    dryRun,
    scanned: 0,
    referenced: 0,
    skippedRecent: 0,
    orphans: [],
    deleted: [],
    failed: [],
  };

  const directory = getImagesDirectory();
  if (!directory.exists) return result;

  let entries: (File | Directory)[];
  try {
    entries = directory.list();
  } catch (error) {
    throw new ImageStorageError(
      'FILE_NOT_ACCESSIBLE',
      'Could not list the images directory',
      error,
    );
  }

  const now = Date.now();
  for (const entry of entries) {
    if (!(entry instanceof File)) continue;
    result.scanned += 1;

    if (referenced.has(entry.name)) {
      result.referenced += 1;
      continue;
    }

    // If the age is unknown, play safe and keep the file.
    const timestamp = entry.lastModified ?? entry.creationTime;
    if (timestamp == null || now - timestamp < minAgeMs) {
      result.skippedRecent += 1;
      continue;
    }

    result.orphans.push(entry.name);
    if (dryRun) continue;

    try {
      entry.delete();
      result.deleted.push(entry.name);
    } catch (error) {
      const failure: DeleteFailure = {
        fileName: entry.name,
        error: new ImageStorageError('DELETE_FAILED', 'Failed to delete orphan file', error),
      };
      result.failed.push(failure);
    }
  }

  return result;
}
