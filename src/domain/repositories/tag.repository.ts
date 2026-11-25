
import type {
  Tag,
  CreateTagDTO,
  UpdateTagDTO,
} from "../entities/tag";

export interface TagRepository {
  getAll(): Promise<Tag[]>;

  getById(id: string): Promise<Tag | null>;

  getByName(name: string): Promise<Tag | null>;

  create(input: CreateTagDTO): Promise<Tag>;

  update(
    id: string,
    input: UpdateTagDTO,
  ): Promise<Tag | null>;

  delete(id: string): Promise<void>;
}
