import type { NoteWithDetails } from "@/domain/entities/note";
import type { Tag } from "@/domain/entities/tag";

/** The distinct tags used by these notes. */
export function tagsOf(notes: NoteWithDetails[]): Tag[] {
  return [...new Map(notes.flatMap((n) => n.tags).map((tag) => [tag.id, tag])).values()];
}
