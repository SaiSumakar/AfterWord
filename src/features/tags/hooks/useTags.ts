import { useTagStore, type TagState } from "@/features/tags/stores/tag.store";

export type UseTagsResult = Pick<
  TagState,
  | "tags"
  | "fetchTags"
  | "createTag"
  | "updateTag"
  | "deleteTag"
>;

export function useTags(): UseTagsResult {
  const tags = useTagStore((state) => state.tags);
  const fetchTags = useTagStore((state) => state.fetchTags);
  const createTag = useTagStore((state) => state.createTag);
  const updateTag = useTagStore((state) => state.updateTag);
  const deleteTag = useTagStore((state) => state.deleteTag);

  return {
    tags,
    fetchTags,
    createTag,
    updateTag,
    deleteTag,
  };
}