// Valid reading statuses for a book
export const BOOK_STATUSES = [
  "WANT_TO_READ",
  "CURRENTLY_READING",
  "FINISHED",
] as const;

export type BookStatus = (typeof BOOK_STATUSES)[number];

// Domain representation of a book
export interface Book {
  id: string;

  title: string;
  authors: string[];

  isbn: string | null;
  language: string | null;

  totalPages: number | null;
  currentPage: number;

  coverImageUri: string | null;

  status: BookStatus;

  createdAt: Date;
  updatedAt: Date;
}

export interface CreateBookDTO {
  title: string;
  authors: string[];

  isbn?: string | null;
  language?: string | null;

  totalPages?: number | null;
  currentPage?: number;

  coverImageUri?: string | null;

  status?: BookStatus;
}

export interface UpdateBookDTO {
  id: string;

  title?: string;
  authors?: string[];

  isbn?: string | null;
  language?: string | null;

  totalPages?: number | null;
  currentPage?: number;

  coverImageUri?: string | null;

  status?: BookStatus;
}