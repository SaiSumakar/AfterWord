import { Alert } from "react-native";

import type { BookStatus } from "@/domain/entities/book";
import { deleteImage, getImageUri } from "@/infrastructure/storage/image-storage";

export const STATUS_LABELS: Record<BookStatus, string> = {
  CURRENTLY_READING: "Reading",
  WANT_TO_READ: "Want to read",
  FINISHED: "Finished",
};

// Books store the cover's file name: absolute paths can change between app updates.
export function coverUri(cover: string): string {
  return cover.includes("://") ? cover : getImageUri(cover);
}

export function deleteCover(cover: string | null) {
  if (cover && !cover.includes("://")) {
    deleteImage(cover).catch((error) => console.warn("Cover cleanup failed", error));
  }
}

export function showError(error: unknown) {
  Alert.alert(
    "Something went wrong",
    error instanceof Error ? error.message : String(error),
  );
}
