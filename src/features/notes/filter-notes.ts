import type { NoteWithDetails } from "@/domain/entities/note";
import type { Tag } from "@/domain/entities/tag";
import { htmlToPlain } from "@/shared/utils/note-text";

export function filterNotes(notes: NoteWithDetails[], query: string, tagId: string | null) {
  const needle = query.trim().toLowerCase();
  return notes.filter(
    (note) =>
      (!tagId || note.tags.some((tag) => tag.id === tagId)) &&
      [note.title, note.referenceText, htmlToPlain(note.content)]
        .join(" ")
        .toLowerCase()
        .includes(needle),
  );
}

/** The distinct tags used by these notes. */
export function tagsOf(notes: NoteWithDetails[]): Tag[] {
  return [...new Map(notes.flatMap((n) => n.tags).map((tag) => [tag.id, tag])).values()];
}
