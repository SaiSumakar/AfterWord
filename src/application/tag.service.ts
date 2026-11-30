import type {
  Tag,
  CreateTagDTO,
  UpdateTagDTO,
} from "@/domain/entities/tag";
import type { TagRepository } from "@/domain/repositories/tag.repository";

import {
  ConflictError,
  NotFoundError,
  RepositoryError,
  ValidationError,
} from "@/application/errors";

export class TagService {
  constructor(
    private readonly tagRepository: TagRepository,
  ) {}

  private isTagNameUniqueConstraintError(error: unknown): boolean {
    if (
      typeof error !== "object" ||
      error === null ||
      !("message" in error) ||
      typeof error.message !== "string"
    ) {
      return false;
    }

    return /UNIQUE constraint failed:\s*(?:[\w]+\.)?tags\.name\b|tags_name_unique/i.test(
      error.message,
    );
  }

  private async executeRepository<T>(
    operation: () => Promise<T>,
    action: string,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (
        error instanceof ValidationError ||
        error instanceof NotFoundError ||
        error instanceof ConflictError
      ) {
        throw error;
      }

      if (this.isTagNameUniqueConstraintError(error)) {
        throw new ConflictError("A tag with this name already exists.");
      }

      if (error instanceof RepositoryError) {
        throw error;
      }

      throw new RepositoryError(`Failed to ${action}.`, error);
    }
  }

  private validateId(id: unknown): string {
    if (typeof id !== "string" || !id.trim()) {
      throw new ValidationError("Invalid tag ID.");
    }

    return id.trim();
  }

  private normalizeName(name: unknown): string {
    if (typeof name !== "string") {
      throw new ValidationError("Tag name must be a string.");
    }

    const normalized = name.trim();
    if (!normalized) {
      throw new ValidationError("Tag name is required.");
    }

    return normalized;
  }

  private normalizeColor(color: unknown): string | null {
    if (color === undefined || color === null) {
      return null;
    }

    if (
      typeof color !== "string" ||
      !/^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(color)
    ) {
      throw new ValidationError(
        "Tag color must be a hex color in #RGB or #RRGGBB format.",
      );
    }

    return color;
  }

  private async getExistingTag(id: unknown): Promise<Tag> {
    const tagId = this.validateId(id);
    const tag = await this.executeRepository(
      () => this.tagRepository.getById(tagId),
      "retrieve tag",
    );

    if (!tag) {
      throw new NotFoundError(`Tag with ID "${tagId}" was not found.`);
    }

    return tag;
  }

  async createTag(data: CreateTagDTO): Promise<Tag> {
    if (!data || typeof data !== "object") {
      throw new ValidationError("Invalid tag data.");
    }

    const name = this.normalizeName(data.name);
    const color = this.normalizeColor(data.color);
    const existing = await this.executeRepository(
      () => this.tagRepository.getByName(name),
      "check tag name",
    );

    if (existing) {
      throw new ConflictError("A tag with this name already exists.");
    }

    return this.executeRepository(
      () => this.tagRepository.create({ name, color }),
      "create tag",
    );
  }

  async updateTag(id: string, data: UpdateTagDTO): Promise<Tag> {
    if (!data || typeof data !== "object") {
      throw new ValidationError("Invalid tag update data.");
    }

    const existing = await this.getExistingTag(id);
    const tagId = existing.id;
    const updates: UpdateTagDTO = {};

    if (data.name !== undefined) {
      const name = this.normalizeName(data.name);
      if (name !== existing.name) {
        const tagWithName = await this.executeRepository(
          () => this.tagRepository.getByName(name),
          "check tag name",
        );

        if (tagWithName && tagWithName.id !== tagId) {
          throw new ConflictError("A tag with this name already exists.");
        }
      }
      updates.name = name;
    }

    if (data.color !== undefined) {
      updates.color = this.normalizeColor(data.color);
    }

    if (Object.keys(updates).length === 0) {
      return existing;
    }

    const updatedTag = await this.executeRepository(
      () => this.tagRepository.update(tagId, updates),
      "update tag",
    );

    if (!updatedTag) {
      throw new NotFoundError(`Tag with ID "${tagId}" was not found.`);
    }

    return updatedTag;
  }

  async deleteTag(id: string): Promise<void> {
    const tag = await this.getExistingTag(id);
    await this.executeRepository(
      () => this.tagRepository.delete(tag.id),
      "delete tag",
    );
  }

  async getAllTags(): Promise<Tag[]> {
    return this.executeRepository(
      () => this.tagRepository.getAll(),
      "retrieve tags",
    );
  }
}
