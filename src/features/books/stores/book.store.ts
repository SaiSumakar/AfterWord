import { create } from "zustand";

import { container } from "@/di/container";
import { useNoteStore } from "@/features/notes/stores/note.store";
import type {
  Book,
  CreateBookDTO,
  UpdateBookDTO,
} from "@/domain/entities/book";

export interface BookState {
  books: Book[];
  isLoading: boolean;
  error: string | null;
  fetchBooks: () => Promise<Book[]>;
  fetchBookById: (id: string) => Promise<Book>;
  createBook: (data: CreateBookDTO) => Promise<Book>;
  updateBook: (data: UpdateBookDTO) => Promise<Book>;
  deleteBook: (id: string) => Promise<void>;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred.";
}

export const useBookStore = create<BookState>((set) => {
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

  const upsertBook = (book: Book): void => {
    set((state) => {
      const index = state.books.findIndex(({ id }) => id === book.id);

      if (index === -1) {
        return { books: [book, ...state.books] }; // newest first, as loaded
      }

      return {
        books: state.books.map((existingBook) =>
          existingBook.id === book.id ? book : existingBook,
        ),
      };
    });
  };

  return {
    books: [],
    isLoading: false,
    error: null,

    fetchBooks: () =>
      run(async () => {
        const books = await container.bookService.getAllBooks();
        set({ books });
        return books;
      }),

    fetchBookById: (id) =>
      run(async () => {
        const book = await container.bookService.getBookById(id);
        upsertBook(book);
        return book;
      }),

    createBook: (data) =>
      run(async () => {
        const book = await container.bookService.createBook(data);
        upsertBook(book);
        return book;
      }),

    updateBook: (data) =>
      run(async () => {
        const book = await container.bookService.updateBook(data);
        upsertBook(book);
        return book;
      }),

    deleteBook: (id) =>
      run(async () => {
        await container.bookService.deleteBook(id);
        set((state) => ({
          books: state.books.filter((book) => book.id !== id.trim()),
        }));
        // The database deletes the book's notes with it.
        useNoteStore.setState((state) => ({
          notes: state.notes.filter((note) => note.bookId !== id.trim()),
        }));
      }),
  };
});
