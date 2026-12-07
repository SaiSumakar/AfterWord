
import { randomUUID } from "expo-crypto";
import { eq, asc } from "drizzle-orm";

import { tags } from "@/infrastructure/database/schema/tags";
import { getDatabase } from "../db";

import type {
  Tag,
  CreateTagDTO,
  UpdateTagDTO,
} from "@/domain/entities/tag";

import type { TagRepository } from "@/domain/repositories/tag.repository";

export class SQLiteTagRepository implements TagRepository {
  private readonly db = getDatabase();

  async getAll(): Promise<Tag[]> {
    return this.db
      .select()
      .from(tags)
      .orderBy(asc(tags.name));
  }

  async getById(id: string): Promise<Tag | null> {
    const result = await this.db
      .select()
      .from(tags)
      .where(eq(tags.id, id))
      .limit(1);

    return result[0] ?? null;
  }

  async getByName(name: string): Promise<Tag | null> {
    const result = await this.db
      .select()
      .from(tags)
      .where(eq(tags.name, name.trim()))
      .limit(1);

    return result[0] ?? null;
  }

  async create(input: CreateTagDTO): Promise<Tag> {
    const now = new Date();

    const result = await this.db
      .insert(tags)
      .values({
        id: randomUUID(),
        name: input.name.trim(),
        color: input.color ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return result[0];
  }

  async update(
    id: string,
    input: UpdateTagDTO,
  ): Promise<Tag | null> {
    const updateData: Partial<typeof tags.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (input.name !== undefined) {
      updateData.name = input.name.trim();
    }

    if (input.color !== undefined) {
      updateData.color = input.color;
    }

    const result = await this.db
      .update(tags)
      .set(updateData)
      .where(eq(tags.id, id))
      .returning();

    return result[0] ?? null;
  }

  async delete(id: string): Promise<void> {
    await this.db
      .delete(tags)
      .where(eq(tags.id, id));
  }
}
