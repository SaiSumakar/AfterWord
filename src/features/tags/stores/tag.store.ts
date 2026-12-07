import { create } from "zustand";

import { container } from "@/di/container";
import { useNoteStore } from "@/features/notes/stores/note.store";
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
      const tags = exists
        ? state.tags.map((existingTag) =>
            existingTag.id === tag.id ? tag : existingTag,
          )
        : [...state.tags, tag];
      return { tags: tags.sort((a, b) => (a.name < b.name ? -1 : 1)) }; // by name, as loaded
    });
  };

  /** Notes carry copies of their tags. `null` removes the tag from them. */
  const updateNoteTags = (id: string, tag: Tag | null): void => {
    useNoteStore.setState((state) => ({
      notes: state.notes.map((note) =>
        note.tags.some((t) => t.id === id)
          ? { ...note, tags: note.tags.flatMap((t) => (t.id !== id ? t : (tag ?? []))) }
          : note,
      ),
    }));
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
        updateNoteTags(tag.id, tag);
        return tag;
      }),

    deleteTag: (id) =>
      run(async () => {
        await container.tagService.deleteTag(id);
        set((state) => ({
          tags: state.tags.filter((tag) => tag.id !== id.trim()),
        }));
        updateNoteTags(id.trim(), null);
      }),
  };
});
