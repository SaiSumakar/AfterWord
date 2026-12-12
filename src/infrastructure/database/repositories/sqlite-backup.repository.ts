import {
  BACKUP_TABLES,
  type BackupData,
  type BackupRepository,
  type BackupRow,
  type ImportResult,
} from "@/domain/repositories/backup.repository";
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  DEVICE_SETTINGS,
  audioFileNames,
  imageFileNames,
  parseBackup,
  restoreBackup,
} from "@/infrastructure/backup/backup-importer";

import { getDatabase } from "../db";

export class SQLiteBackupRepository implements BackupRepository {
  // Raw client: rows are exported exactly as stored, with no type conversion.
  private readonly client = getDatabase().$client;

  async dump(): Promise<BackupData> {
    const data = {
      meta: { format: BACKUP_FORMAT, version: BACKUP_VERSION, createdAt: Date.now() },
    } as BackupData;

    for (const table of BACKUP_TABLES) {
      data[table] = await this.client.getAllAsync<BackupRow>(`SELECT * FROM "${table}"`);
    }
    data.settings = data.settings.filter((row) => !DEVICE_SETTINGS.includes(row.key as string));
    return data;
  }

  parse(json: unknown): BackupData {
    return parseBackup(json);
  }

  imageFileNames(data: BackupData): string[] {
    return imageFileNames(data);
  }

  audioFileNames(data: BackupData): string[] {
    return audioFileNames(data);
  }

  async restore(data: BackupData): Promise<ImportResult> {
    let result: ImportResult | undefined;
    // Same connection as the app, so foreign keys are enforced. Nothing else writes during an import.
    await this.client.withTransactionAsync(async () => {
      result = await restoreBackup(this.client, data);
    });
    return result!;
  }
}
