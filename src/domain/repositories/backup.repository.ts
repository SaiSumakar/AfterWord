export const BACKUP_TABLES = [
  "books",
  "tags",
  "notes",
  "note_tags",
  "note_images",
  "note_audio",
  "settings",
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];

/** A row exactly as SQLite stores it (column name → value). */
export type BackupRow = Record<string, unknown>;

export type BackupData = {
  meta: { format: string; version: number; createdAt: number };
} & Record<BackupTable, BackupRow[]>;

export interface ImportResult {
  /** Rows inserted per table. Rows that already existed are not counted. */
  added: Record<BackupTable, number>;
}

/**
 * Whole-database backup. Implementations belong to the infrastructure layer.
 */
export interface BackupRepository {
  /** Every user table, as stored. */
  dump(): Promise<BackupData>;

  /** Validates a parsed backup.json and upgrades it to the current format. */
  parse(json: unknown): BackupData;

  /** Image file names the backup's rows point to. */
  imageFileNames(data: BackupData): string[];

  /** Voice clip file names the backup's rows point to. */
  audioFileNames(data: BackupData): string[];

  /** Adds the backup's rows in one transaction. Existing rows are kept. */
  restore(data: BackupData): Promise<ImportResult>;
}
