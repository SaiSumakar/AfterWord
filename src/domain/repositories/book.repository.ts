import type { Book, CreateBookDTO, UpdateBookDTO } from "../entities/book";

/**
 * Defines the operations available for managing books.
 *
 * Implementations belong to the infrastructure layer.
 */
export interface BookRepository {
  /**
   * Create a new book.
   */
  create(data: CreateBookDTO): Promise<Book>;

  /**
   * Find a book by its ID.
   */
  findById(id: string): Promise<Book | null>;

  /**
   * Find a book by its normalized ISBN.
   */
  findByISBN(isbn: string): Promise<Book | null>;

  /**
   * Retrieve all books.
   */
  findAll(): Promise<Book[]>;

  /**
   * Update an existing book.
   */
  update(data: UpdateBookDTO): Promise<Book | null>;

  /**
   * Delete a book by its ID.
   */
  delete(id: string): Promise<void>;
}