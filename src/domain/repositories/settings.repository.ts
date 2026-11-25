import type { Setting, UpsertSettingDTO } from "../entities/setting";

/**
 * Defines the operations available for managing application settings.
 *
 * Implementations belong to the infrastructure layer.
 */
export interface SettingsRepository {
  /** Retrieve all settings. */
  getAll(): Promise<Setting[]>;

  /** Find a setting by its key. */
  getByKey(key: string): Promise<Setting | null>;

  /** Insert a setting or update its value when the key already exists. */
  upsert(data: UpsertSettingDTO): Promise<Setting>;

  /** Delete a setting by its key. */
  delete(key: string): Promise<void>;
}
