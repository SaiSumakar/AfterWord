/**
 * Typed errors for the image storage service.
 * Callers can branch on `error.code` instead of parsing messages.
 */
export type ImageStorageErrorCode =
  | 'INVALID_URI'
  | 'INVALID_FILE_NAME'
  | 'INVALID_OPTIONS'
  | 'FILE_NOT_FOUND'
  | 'FILE_NOT_ACCESSIBLE'
  | 'UNSUPPORTED_FORMAT'
  | 'PROCESSING_FAILED'
  | 'COPY_FAILED'
  | 'INSUFFICIENT_STORAGE'
  | 'DELETE_FAILED'
  | 'NOT_IMPLEMENTED'
  | 'UNKNOWN';

export class ImageStorageError extends Error {
  readonly code: ImageStorageErrorCode;
  /** The underlying error (native or library), if any. */
  readonly originalError?: unknown;

  constructor(
    code: ImageStorageErrorCode,
    message: string,
    originalError?: unknown,
  ) {
    super(message);
    // Keeps `instanceof` working when classes are transpiled.
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'ImageStorageError';
    this.code = code;
    this.originalError = originalError;
  }
}

export function isImageStorageError(error: unknown): error is ImageStorageError {
  return (
    error instanceof ImageStorageError ||
    (typeof error === 'object' &&
      error !== null &&
      (error as { name?: unknown }).name === 'ImageStorageError')
  );
}

const OUT_OF_SPACE_PATTERN =
  /enospc|no space left|not enough space|insufficient (storage|space)|disk (is )?full|out of (disk )?space/i;

function errorMessageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error) ?? '';
  } catch {
    return '';
  }
}

/** Best-effort detection: native error messages differ per platform and OS version. */
export function looksLikeOutOfSpace(error: unknown): boolean {
  return OUT_OF_SPACE_PATTERN.test(errorMessageOf(error));
}

/**
 * Normalises any thrown value into an ImageStorageError.
 * Already-typed errors pass through unchanged; out-of-space failures are
 * promoted to INSUFFICIENT_STORAGE; everything else gets `fallbackCode`.
 */
export function toImageStorageError(
  error: unknown,
  fallbackCode: ImageStorageErrorCode,
  fallbackMessage: string,
): ImageStorageError {
  if (isImageStorageError(error)) return error;
  if (looksLikeOutOfSpace(error)) {
    return new ImageStorageError(
      'INSUFFICIENT_STORAGE',
      'Not enough storage space to save the image',
      error,
    );
  }
  return new ImageStorageError(fallbackCode, fallbackMessage, error);
}
