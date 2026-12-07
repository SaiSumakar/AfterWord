import { RepositoryError } from "@/application/errors";
import type { Setting, UpsertSettingDTO } from "@/domain/entities/setting";
import type { SettingsRepository } from "@/domain/repositories/settings.repository";
import type { SettingKey } from "@/domain/settings/setting-keys";

export class SettingsService {
  constructor(private readonly settingsRepository: SettingsRepository) {}

  async getAll(): Promise<Setting[]> {
    try {
      return await this.settingsRepository.getAll();
    } catch (error) {
      throw new RepositoryError("Failed to retrieve settings.", error);
    }
  }

  async set<K extends SettingKey>(data: UpsertSettingDTO<K>): Promise<void> {
    try {
      await this.settingsRepository.upsert(data);
    } catch (error) {
      throw new RepositoryError("Failed to save the setting.", error);
    }
  }
}
