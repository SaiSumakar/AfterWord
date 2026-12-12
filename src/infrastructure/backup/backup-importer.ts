import type { SQLiteBindValue, SQLiteDatabase } from "expo-sqlite";

import { ValidationError } from "@/application/errors";
import {
  BACKUP_TABLES,
  type BackupData,
  type BackupRow,
  type BackupTable,
  type ImportResult,
} from "@/domain/repositories/backup.repository";
import { assertValidFileName } from "@/infrastructure/storage/image-validation";

/**
 * The only file that knows the backup format.
 *
 * When a migration changes the schema in a way old backups don't fit:
 * bump BACKUP_VERSION and add an upgrader from the previous version.
 * Export needs no change: it dumps every column as stored.
 */

export const BACKUP_FORMAT = "afterword-backup";
export const BACKUP_VERSION = 2;

/** Settings that describe this device, not the user's choices. Never exported or imported. */
export const DEVICE_SETTINGS = ["search_index_ready", "last_backup_at"];

type Upgrader = (data: BackupData) => BackupData;

// upgraders[n] turns a version n backup into version n + 1.
const upgraders: Record<number, Upgrader> = {
  // Version 2 added voice clips.
  1: (data) => ({ ...data, note_audio: [] }),
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSqlValue = (value: unknown): value is SQLiteBindValue =>
  value === null || typeof value === "string" || typeof value === "number";

const invalid = () => new ValidationError("This backup file is damaged or not an AfterWord backup.");

export function parseBackup(json: unknown): BackupData {
  if (!isObject(json) || !isObject(json.meta) || json.meta.format !== BACKUP_FORMAT) {
    throw new ValidationError("This file is not an AfterWord backup.");
  }

  const version = json.meta.version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) throw invalid();
  if (version > BACKUP_VERSION) {
    throw new ValidationError("This backup was made by a newer version of AfterWord. Update the app first.");
  }

  // Upgraded first, so tables added since the backup was made exist before they are checked.
  let data = json as BackupData;
  for (let v = version; v < BACKUP_VERSION; v++) {
    const upgrade = upgraders[v];
    if (!upgrade) throw invalid();
    data = upgrade(data);
  }
  data.meta.version = BACKUP_VERSION;

  for (const table of BACKUP_TABLES) {
    const rows = data[table];
    if (!Array.isArray(rows)) throw invalid();
    for (const row of rows) {
      if (!isObject(row) || !Object.values(row).every(isSqlValue)) throw invalid();
    }
  }

  // Every file name must be safe before anything touches the disk.
  imageFileNames(data);
  audioFileNames(data);
  return data;
}

/** Voice clip file names the rows point to. Throws on unsafe names. */
export function audioFileNames(data: BackupData): string[] {
  const names = [...new Set(data.note_audio.map((row) => row.file_name as string))];
  for (const name of names) {
    try {
      assertValidFileName(name);
    } catch {
      throw invalid();
    }
  }
  return names;
}

/** Image file names the rows point to. Covers that are web URLs are skipped. Throws on unsafe names. */
export function imageFileNames(data: BackupData): string[] {
  const names = new Set<string>();
  for (const row of data.note_images) names.add(row.file_name as string);
  for (const row of data.books) {
    const cover = row.cover_image_uri;
    if (typeof cover === "string" && !cover.includes("://")) names.add(cover);
  }
  for (const name of names) {
    try {
      assertValidFileName(name);
    } catch {
      throw invalid();
    }
  }
  return [...names];
}

/**
 * Adds the backup's rows. Must run inside a transaction: any error rolls everything back.
 * Rows whose id already exists are skipped, and existing notes are not changed. A tag with an existing name, or a book with an
 * existing ISBN, is matched to the existing row, and rows that point to it are remapped.
 */
export async function restoreBackup(db: SQLiteDatabase, data: BackupData): Promise<ImportResult> {
  const added = Object.fromEntries(BACKUP_TABLES.map((t) => [t, 0])) as Record<BackupTable, number>;

  // Column names come from the real schema, never from the file.
  const columns = async (table: BackupTable) =>
    new Set((await db.getAllAsync<{ name: string }>(`PRAGMA table_info("${table}")`)).map((c) => c.name));

  const insert = async (table: BackupTable, row: BackupRow, cols: Set<string>) => {
    const keys = Object.keys(row).filter((k) => cols.has(k));
    if (keys.length === 0) throw invalid();
    const result = await db.runAsync(
      `INSERT INTO "${table}" (${keys.map((k) => `"${k}"`).join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`,
      keys.map((k) => row[k] as SQLiteBindValue),
    );
    added[table] += result.changes;
  };

  const exists = async (table: BackupTable, column: string, value: unknown) =>
    value != null &&
    (await db.getFirstAsync(`SELECT 1 FROM "${table}" WHERE "${column}" = ? LIMIT 1`, [value as SQLiteBindValue])) !== null;

  const idOf = async (table: BackupTable, column: string, value: unknown) =>
    value == null
      ? null
      : ((await db.getFirstAsync<{ id: string }>(`SELECT id FROM "${table}" WHERE "${column}" = ? LIMIT 1`, [value as SQLiteBindValue]))?.id ?? null);

  // Backup id → id used in this database.
  const bookIds = new Map<unknown, unknown>();
  const tagIds = new Map<unknown, unknown>();
  // Tags and images are only attached to notes added now, so an existing note is left as it is.
  const newNotes = new Set<unknown>();

  let cols = await columns("books");
  for (const row of data.books) {
    if (await exists("books", "id", row.id)) continue;
    const sameIsbn = await idOf("books", "isbn", row.isbn);
    if (sameIsbn) bookIds.set(row.id, sameIsbn);
    else await insert("books", row, cols);
  }

  cols = await columns("tags");
  for (const row of data.tags) {
    if (await exists("tags", "id", row.id)) continue;
    const sameName = await idOf("tags", "name", row.name);
    if (sameName) tagIds.set(row.id, sameName);
    else await insert("tags", row, cols);
  }

  cols = await columns("notes");
  for (const row of data.notes) {
    if (await exists("notes", "id", row.id)) continue;
    await insert("notes", { ...row, book_id: bookIds.get(row.book_id) ?? row.book_id }, cols);
    newNotes.add(row.id);
  }

  cols = await columns("note_tags");
  for (const row of data.note_tags) {
    if (!newNotes.has(row.note_id)) continue;
    await insert("note_tags", { ...row, tag_id: tagIds.get(row.tag_id) ?? row.tag_id }, cols);
  }

  cols = await columns("note_images");
  for (const row of data.note_images) {
    if (!newNotes.has(row.note_id) || (await exists("note_images", "id", row.id))) continue;
    await insert("note_images", row, cols);
  }

  cols = await columns("note_audio");
  for (const row of data.note_audio) {
    if (!newNotes.has(row.note_id) || (await exists("note_audio", "id", row.id))) continue;
    await insert("note_audio", row, cols);
  }

  // The user's current preferences win over the backup's.
  cols = await columns("settings");
  for (const row of data.settings) {
    if (DEVICE_SETTINGS.includes(row.key as string) || (await exists("settings", "key", row.key))) continue;
    await insert("settings", row, cols);
  }

  // New notes are not in the search index yet; this makes the app rebuild it.
  await db.runAsync(`DELETE FROM settings WHERE key = 'search_index_ready'`);

  return { added };
}
