import type { Setting, UpsertSettingDTO } from "../entities/setting";
import type { SettingKey } from "../settings/setting-keys";

/**
 * Defines the operations available for managing application settings.
 *
 * Implementations belong to the infrastructure layer.
 */
export interface SettingsRepository {
  /** Retrieve all settings. */
  getAll(): Promise<Setting[]>;

  /** Find a setting by its key. */
  getByKey<K extends SettingKey>(key: K): Promise<Setting<K> | null>;

  /** Insert a setting or update its value when the key already exists. */
  upsert<K extends SettingKey>(data: UpsertSettingDTO<K>): Promise<Setting<K>>;

  /** Delete a setting by its key. */
  delete(key: SettingKey): Promise<void>;
}
