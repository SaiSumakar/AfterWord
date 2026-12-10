import {
  getUncompressedSize,
  listContents,
  NO_COMPRESSION,
  unzip,
  zip,
  type ZipEntry,
} from "react-native-zip-archive";

import { ValidationError } from "@/application/errors";

// The zip library takes plain file paths, not file:// URIs.
const toPath = (uri: string) => decodeURIComponent(uri.replace(/^file:\/\//, ""));

const NOT_A_BACKUP = new Set(["ERR_CORRUPT_ARCHIVE", "ERR_UNSAFE_PATH", "ERR_UNZIP"]);

async function friendly<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (NOT_A_BACKUP.has((error as { code?: string } | null)?.code ?? "")) {
      throw new ValidationError("This file is damaged or not an AfterWord backup.");
    }
    throw error;
  }
}

/** Zips files into the archive root. Images are already compressed, so they are stored as they are. */
export async function zipFiles(fileUris: string[], targetUri: string): Promise<void> {
  await zip(fileUris.map(toPath), toPath(targetUri), NO_COMPRESSION);
}

export function zipEntries(zipUri: string): Promise<ZipEntry[]> {
  return friendly(listContents(toPath(zipUri)));
}

export function zipUncompressedSize(zipUri: string): Promise<number> {
  return friendly(getUncompressedSize(toPath(zipUri)));
}

export async function unzipTo(zipUri: string, directoryUri: string): Promise<void> {
  await friendly(unzip(toPath(zipUri), toPath(directoryUri)));
}
