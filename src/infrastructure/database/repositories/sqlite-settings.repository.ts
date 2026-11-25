import { asc, eq } from "drizzle-orm";

import type { Setting, UpsertSettingDTO } from "@/domain/entities/setting";
import type { SettingsRepository } from "@/domain/repositories/settings.repository";

import { getDatabase } from "../db";
import { settings } from "../schema/settings";

export class SQLiteSettingsRepository implements SettingsRepository {
  private readonly db = getDatabase();

  async getAll(): Promise<Setting[]> {
    return this.db
      .select()
      .from(settings)
      .orderBy(asc(settings.key));
  }

  async getByKey(key: string): Promise<Setting | null> {
    const result = await this.db
      .select()
      .from(settings)
      .where(eq(settings.key, key))
      .limit(1);

    return result[0] ?? null;
  }

  async upsert(data: UpsertSettingDTO): Promise<Setting> {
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

    return result[0];
  }

  async delete(key: string): Promise<void> {
    await this.db
      .delete(settings)
      .where(eq(settings.key, key));
  }
}
