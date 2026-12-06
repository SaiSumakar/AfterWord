import { asc, eq } from "drizzle-orm";

import type { Setting, UpsertSettingDTO } from "@/domain/entities/setting";
import type { SettingKey } from "@/domain/settings/setting-keys";
import type { SettingValueMap } from "@/domain/settings/setting.types";
import type { SettingsRepository } from "@/domain/repositories/settings.repository";

import { getDatabase } from "../db";
import { settings } from "../schema/settings";

export class SQLiteSettingsRepository implements SettingsRepository {
  private readonly db = getDatabase();

  async getAll(): Promise<Setting[]> {
    const result = await this.db
      .select()
      .from(settings)
      .orderBy(asc(settings.key));

    return result.map((row) => toSetting(row));
  }

  async getByKey<K extends SettingKey>(key: K): Promise<Setting<K> | null> {
    const result = await this.db
      .select()
      .from(settings)
      .where(eq(settings.key, key))
      .limit(1);

    return result[0] ? toSetting<K>(result[0]) : null;
  }

  async upsert<K extends SettingKey>(
    data: UpsertSettingDTO<K>,
  ): Promise<Setting<K>> {
    const updatedAt = new Date();
    const result = await this.db
      .insert(settings)
      .values({ ...data, updatedAt })
      .onConflictDoUpdate({
        target: settings.key,
        set: {
          value: data.value,
          updatedAt,
        },
      })
      .returning();

    const row = result[0];
    if (!row) {
      throw new Error("Failed to upsert setting.");
    }

    return toSetting<K>(row);
  }

  async delete(key: SettingKey): Promise<void> {
    await this.db
      .delete(settings)
      .where(eq(settings.key, key));
  }
}

function toSetting<K extends SettingKey = SettingKey>(
  row: typeof settings.$inferSelect,
): Setting<K> {
  return {
    key: row.key as K,
    value: row.value as SettingValueMap[K],
    updatedAt: row.updatedAt,
  };
}
