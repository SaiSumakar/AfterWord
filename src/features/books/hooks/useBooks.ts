import { useBookStore, type BookState } from "@/features/books/stores/book.store";

export type UseBooksResult = Pick<
  BookState,
  | "books"
  | "isLoading"
  | "error"
  | "fetchBooks"
  | "fetchBookById"
  | "createBook"
  | "updateBook"
  | "deleteBook"
>;

export function useBooks(): UseBooksResult {
  const books = useBookStore((state) => state.books);
  const isLoading = useBookStore((state) => state.isLoading);
  const error = useBookStore((state) => state.error);
  const fetchBooks = useBookStore((state) => state.fetchBooks);
  const fetchBookById = useBookStore((state) => state.fetchBookById);
  const createBook = useBookStore((state) => state.createBook);
  const updateBook = useBookStore((state) => state.updateBook);
  const deleteBook = useBookStore((state) => state.deleteBook);

  return {
    books,
    isLoading,
    error,
    fetchBooks,
    fetchBookById,
    createBook,
    updateBook,
    deleteBook,
  };
}
