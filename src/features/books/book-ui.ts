import { Alert } from "react-native";

import type { BookStatus } from "@/domain/entities/book";
import { getImageUri } from "@/infrastructure/storage/image-storage";

export const STATUS_LABELS: Record<BookStatus, string> = {
  CURRENTLY_READING: "Reading",
  WANT_TO_READ: "Want to read",
  FINISHED: "Finished",
};

// Books store the cover's file name: absolute paths can change between app updates.
export function coverUri(cover: string): string {
  return cover.includes("://") ? cover : getImageUri(cover);
}

export function showError(error: unknown) {
  // The alert shows the friendly message; the terminal needs the underlying cause.
  console.warn(error, (error as { cause?: unknown } | null)?.cause);
  Alert.alert(
    "Something went wrong",
    error instanceof Error ? error.message : String(error),
  );
}
