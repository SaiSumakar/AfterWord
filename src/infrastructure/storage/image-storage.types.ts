import type { ImageStorageError } from './image-storage.errors';

/** Formats the service can write. */
export type ImageFormat = 'jpeg' | 'png' | 'webp';

/** Formats the service can read. HEIC/HEIF inputs are converted to PNG. */
export type DetectedImageFormat = ImageFormat | 'heif';

export interface SaveImageOptions {
  /** Max length of the longest edge in pixels. Default 1920. Never upscales. */
  maxDimension?: number;
  /** Compression quality in (0, 1]. Default 0.8. Ignored for PNG (lossless). */
  quality?: number;
}

/** Metadata returned after a successful save. The repository maps this to the DB row. */
export interface SavedImage {
  /** Current absolute file:// URI. Store `fileName`, not this. */
  uri: string;
  /** UUID-based file name, e.g. "3f2b…c1.jpg". The stable identifier. */
  fileName: string;
  width: number;
  height: number;
  /** Size in bytes of the saved file. */
  fileSize: number;
  /** image/jpeg | image/png | image/webp */
  mimeType: string;
}

export interface ImageFileInfo {
  fileName: string;
  uri: string;
  fileSize: number;
  /** Milliseconds since epoch, or null if unavailable. */
  lastModified: number | null;
}

export interface DeleteFailure {
  fileName: string;
  error: ImageStorageError;
}

export interface DeleteImagesResult {
  deleted: string[];
  /** Files that were already gone (not treated as failures). */
  notFound: string[];
  failed: DeleteFailure[];
}

export interface CleanupOrphansOptions {
  /** Report what would be deleted without deleting. Default false. */
  dryRun?: boolean;
  /**
   * Files newer than this are never deleted, which protects images that were
   * saved but whose DB row has not been committed yet. Default 24 hours.
   */
  minAgeMs?: number;
  /**
   * Safety guard: an empty reference list usually means the DB read failed,
   * and would mark every old image as an orphan. Set true to allow it
   * deliberately (e.g. the user has no images left).
   */
  allowEmptyReferences?: boolean;
}

export interface CleanupOrphansResult {
  dryRun: boolean;
  /** Files found in the images directory. */
  scanned: number;
  /** Files that matched a referenced file name. */
  referenced: number;
  /** Unreferenced files skipped because they are newer than `minAgeMs`. */
  skippedRecent: number;
  /** Unreferenced files old enough to be orphans. */
  orphans: string[];
  deleted: string[];
  failed: DeleteFailure[];
}
