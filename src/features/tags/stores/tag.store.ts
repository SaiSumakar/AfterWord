import { create } from "zustand";

import { container } from "@/di/container";
import type {
  CreateTagDTO,
  Tag,
  UpdateTagDTO,
} from "@/domain/entities/tag";

export interface TagState {
  tags: Tag[];
  isLoading: boolean;
  error: string | null;
  fetchTags: () => Promise<Tag[]>;
  createTag: (data: CreateTagDTO) => Promise<Tag>;
  updateTag: (id: string, data: UpdateTagDTO) => Promise<Tag>;
  deleteTag: (id: string) => Promise<void>;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred.";
}

export const useTagStore = create<TagState>((set) => {
  let activeRequests = 0;

  const run = async <T>(operation: () => Promise<T>): Promise<T> => {
    activeRequests += 1;
    set({ isLoading: true, error: null });

    try {
      return await operation();
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      activeRequests -= 1;
      set({ isLoading: activeRequests > 0 });
    }
  };

  const upsertTag = (tag: Tag): void => {
    set((state) => {
      const exists = state.tags.some(({ id }) => id === tag.id);
      return {
        tags: exists
          ? state.tags.map((existingTag) =>
              existingTag.id === tag.id ? tag : existingTag,
            )
          : [...state.tags, tag],
      };
    });
  };

  return {
    tags: [],
    isLoading: false,
    error: null,

    fetchTags: () =>
      run(async () => {
        const tags = await container.tagService.getAllTags();
        set({ tags });
        return tags;
      }),

    createTag: (data) =>
      run(async () => {
        const tag = await container.tagService.createTag(data);
        upsertTag(tag);
        return tag;
      }),

    updateTag: (id, data) =>
      run(async () => {
        const tag = await container.tagService.updateTag(id, data);
        upsertTag(tag);
        return tag;
      }),

    deleteTag: (id) =>
      run(async () => {
        await container.tagService.deleteTag(id);
        set((state) => ({
          tags: state.tags.filter((tag) => tag.id !== id.trim()),
        }));
      }),
  };
});
