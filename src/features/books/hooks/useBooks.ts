import { useBookStore, type BookState } from "@/features/books/stores/book.store";

export type UseBooksResult = Pick<
  BookState,
  | "books"
  | "fetchBooks"
  | "fetchBookById"
  | "createBook"
  | "updateBook"
  | "deleteBook"
>;

export function useBooks(): UseBooksResult {
  const books = useBookStore((state) => state.books);
  const fetchBooks = useBookStore((state) => state.fetchBooks);
  const fetchBookById = useBookStore((state) => state.fetchBookById);
  const createBook = useBookStore((state) => state.createBook);
  const updateBook = useBookStore((state) => state.updateBook);
  const deleteBook = useBookStore((state) => state.deleteBook);

  return {
    books,
    fetchBooks,
    fetchBookById,
    createBook,
    updateBook,
    deleteBook,
  };
}
