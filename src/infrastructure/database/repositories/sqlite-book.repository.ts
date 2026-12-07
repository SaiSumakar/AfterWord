import { randomUUID } from "expo-crypto";
import { eq, desc } from "drizzle-orm";

import type { BookRepository } from "@/domain/repositories/book.repository";
import type { Book, CreateBookDTO, UpdateBookDTO } from "@/domain/entities/book";

import { getDatabase } from "../db";
import { books } from "../schema/books";

export class SQLiteBookRepository implements BookRepository {
  private readonly db = getDatabase();

  /**
   * Create a new book.
   */
  async create(data: CreateBookDTO): Promise<Book> {
    const now = new Date();

    const book: Book = {
      id: randomUUID(),

      title: data.title,
      authors: data.authors,

      isbn: data.isbn ?? null,
      language: data.language ?? null,

      totalPages: data.totalPages ?? null,
      currentPage: data.currentPage ?? 0,

      coverImageUri: data.coverImageUri ?? null,

      status: data.status ?? "WANT_TO_READ",

      createdAt: now,
      updatedAt: now,
    };

    await this.db.insert(books).values(book);

    return book;
  }

  /**
   * Find a book by its ID.
   */
  async findById(id: string): Promise<Book | null> {
    const result = await this.db
      .select()
      .from(books)
      .where(eq(books.id, id))
      .limit(1);

    return result[0] ?? null;
  }

  /**
   * Find a book by its normalized ISBN.
   */
  async findByISBN(isbn: string): Promise<Book | null> {
    const result = await this.db
      .select()
      .from(books)
      .where(eq(books.isbn, isbn))
      .limit(1);

    return result[0] ?? null;
  }

  /**
   * Retrieve all books.
   * Newest books appear first.
   */
  async findAll(): Promise<Book[]> {
    return this.db
      .select()
      .from(books)
      .orderBy(desc(books.createdAt));
  }

  /**
   * Update an existing book.
   */
  async update(data: UpdateBookDTO): Promise<Book | null> {
    const { id, ...updates } = data;

    if (Object.keys(updates).length === 0) {
      return this.findById(id);
    }

    await this.db
      .update(books)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(books.id, id));

    return this.findById(id);
  }

  /**
   * Delete a book by its ID.
   */
  async delete(id: string): Promise<void> {
    await this.db
      .delete(books)
      .where(eq(books.id, id));
  }
}