import type { Book } from "@/domain/entities/book";

/** What saving `text` as the current page of `book` should do. */
export function pageProgress(text: string, { totalPages, status }: Pick<Book, "totalPages" | "status">) {
  const page = Number(text);
  if (!/^\d+$/.test(text) || (totalPages !== null && page > totalPages)) {
    return { error: totalPages === null ? "Enter a page number" : `Enter a page from 0 to ${totalPages}` };
  }
  return {
    page,
    startReading: status === "WANT_TO_READ" && page > 0,
    askFinished: status !== "FINISHED" && !!totalPages && page === totalPages,
  };
}
