import { container } from "@/di/container";
import type { Book } from "@/domain/entities/book";
import { SETTING_KEYS } from "@/domain/settings/setting-keys";
import { showSummaryPrompt } from "@/features/books/components/SummarySheet";
import { useBookStore } from "@/features/books/stores/book.store";
import { finishTitle, pickFinishTitle } from "@/features/books/finish-titles";
import { useNoteStore } from "@/features/notes/stores/note.store";
import { haptics } from "@/features/settings/haptics";

/** Marks the book finished, then asks for a summary if it does not have one yet. */
export async function finishBook(book: Book): Promise<void> {
  await useBookStore.getState().updateBook({ id: book.id, status: "FINISHED" });
  haptics.bookFinished();

  const hasSummary = useNoteStore
    .getState()
    .notes.some((note) => note.bookId === book.id && note.kind === "summary");
  if (hasSummary) return;

  const settings = await container.settingsService.getAll();
  const last = settings.find((s) => s.key === SETTING_KEYS.BOOKS.LAST_FINISH_TITLE)?.value;
  const index = pickFinishTitle(last === undefined ? null : Number(last));
  showSummaryPrompt(book, finishTitle(index, book.title));
  await container.settingsService.set({ key: SETTING_KEYS.BOOKS.LAST_FINISH_TITLE, value: String(index) });
}
