import type { ImageFormat } from './image-storage.types';

/** Sub-directory of the app's document directory that holds all images. */
export const IMAGES_DIRECTORY_NAME = 'images';

export const DEFAULT_MAX_DIMENSION = 1920;
export const DEFAULT_QUALITY = 0.8;

/** Orphan cleanup never touches files younger than this unless overridden. */
export const DEFAULT_ORPHAN_MIN_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Disk-space heuristic: require `sourceSize * multiplier + buffer` free bytes.
 * The multiplier is generous because HEIC -> PNG can be much larger than the source.
 */
export const DISK_SPACE_MULTIPLIER = 3;
export const DISK_SPACE_BUFFER_BYTES = 20 * 1024 * 1024;

/** Enough bytes to identify JPEG, PNG, WebP and HEIF headers. */
export const HEADER_BYTES_TO_READ = 32;

export const FORMAT_INFO: Record<
  ImageFormat,
  { mimeType: string; extension: string }
> = {
  jpeg: { mimeType: 'image/jpeg', extension: 'jpg' },
  png: { mimeType: 'image/png', extension: 'png' },
  webp: { mimeType: 'image/webp', extension: 'webp' },
};
