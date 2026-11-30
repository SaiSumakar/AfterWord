import { useTagStore, type TagState } from "@/features/tags/stores/tag.store";

export type UseTagsResult = Pick<
  TagState,
  | "tags"
  | "isLoading"
  | "error"
  | "fetchTags"
  | "createTag"
  | "updateTag"
  | "deleteTag"
>;

export function useTags(): UseTagsResult {
  const tags = useTagStore((state) => state.tags);
  const isLoading = useTagStore((state) => state.isLoading);
  const error = useTagStore((state) => state.error);
  const fetchTags = useTagStore((state) => state.fetchTags);
  const createTag = useTagStore((state) => state.createTag);
  const updateTag = useTagStore((state) => state.updateTag);
  const deleteTag = useTagStore((state) => state.deleteTag);

  return {
    tags,
    isLoading,
    error,
    fetchTags,
    createTag,
    updateTag,
    deleteTag,
  };
}