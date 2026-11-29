import { ImageStorageError } from './image-storage.errors';

/**
 * Placeholder for a future thumbnail service (not part of the MVP).
 *
 * Intended design when implemented:
 * - Thumbnails live in `<document>/images/thumbnails/<size>/<fileName>`,
 *   so a thumbnail is always addressable from the original `fileName`.
 * - `deleteImage` / `deleteImages` in image-storage.ts should also remove
 *   the matching thumbnails.
 */
export interface ImageThumbnailService {
  /** Creates (or reuses) a thumbnail whose longest edge is `size` px. Returns its URI. */
  getThumbnailUri(fileName: string, size: number): Promise<string>;
  /** Removes all thumbnails generated for `fileName`. */
  deleteThumbnails(fileName: string): Promise<void>;
}

function notImplemented(): never {
  throw new ImageStorageError('NOT_IMPLEMENTED', 'Thumbnails are not implemented yet');
}

export const imageThumbnailService: ImageThumbnailService = {
  async getThumbnailUri() {
    return notImplemented();
  },
  async deleteThumbnails() {
    return notImplemented();
  },
};
