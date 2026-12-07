// Run: node scripts/check-services.mjs  (real services, in-memory fakes)
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import ts from "typescript";

const src = new URL("../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith("@/")) return next(specifier, context);
    const url = new URL(`${specifier.slice(2)}.ts`, src);
    assert.ok(existsSync(url), `missing ${url}`);
    return { url: url.href, shortCircuit: true };
  },
  load(url, context, next) {
    if (!url.endsWith(".ts")) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    return { format: "module", source: outputText, shortCircuit: true };
  },
});

const { BookService } = await import("@/application/book.service");
const { NoteService } = await import("@/application/note.service");

const table = () => {
  const rows = new Map();
  let id = 0;
  return {
    rows,
    create: async (data) => {
      const row = { ...data, id: `${++id}` };
      rows.set(row.id, row);
      return row;
    },
    findById: async (key) => rows.get(key) ?? null,
    update: async ({ id: key, ...data }) => rows.set(key, { ...rows.get(key), ...data }).get(key),
    delete: async (key) => void rows.delete(key),
  };
};

const files = new Set();
let saved = 0;
const storage = {
  saveImage: async () => {
    const fileName = `${++saved}.jpg`;
    files.add(fileName);
    return { fileName };
  },
  getImageUri: (name) => `file:///images/${name}`,
  deleteImage: async (name) => files.delete(name),
  deleteImages: async (names) => {
    names.forEach((name) => files.delete(name));
    return { deleted: names, notFound: [], failed: [] };
  },
};

const books = table();
books.findByISBN = async (isbn) => [...books.rows.values()].find((b) => b.isbn === isbn) ?? null;
const notes = table();
notes.findByBookId = async () => [...notes.rows.values()];
const images = table();
images.findByNoteId = async (noteId) => [...images.rows.values()].filter((i) => i.noteId === noteId);
images.findByNoteIds = async (ids) => [...images.rows.values()].filter((i) => ids.includes(i.noteId));
const noteTags = { findTagsByNoteIds: async () => [], findByNoteId: async () => [] };

const bookService = new BookService(books, notes, images, storage);
const noteService = new NoteService(notes, books, images, storage, noteTags, {});

// Covers
const book = await bookService.createBook({
  title: "A",
  authors: [],
  isbn: "9780000000001",
  coverImageUri: "file:///tmp/a.jpg",
});
assert.deepEqual([...files], ["1.jpg"]);
await bookService.updateBook({ id: book.id, title: "B", coverImageUri: "1.jpg" });
assert.deepEqual([...files], ["1.jpg"], "unchanged cover is kept");
await bookService.updateBook({ id: book.id, coverImageUri: "content://picked" });
assert.deepEqual([...files], ["2.jpg"], "replaced cover is removed");

// Duplicate ISBN
await assert.rejects(
  bookService.createBook({ title: "C", authors: [], isbn: "978-0000000001" }),
  { name: "ConflictError" },
);
await bookService.updateBook({ id: book.id, isbn: "9780000000001" });

// Photo-only notes
await assert.rejects(noteService.createNote({ bookId: book.id }), { name: "ValidationError" });
await assert.rejects(noteService.createNoteWithImages({ note: { bookId: book.id }, imageUris: [] }), {
  name: "ValidationError",
});
const note = await noteService.createNoteWithImages({
  note: { bookId: book.id },
  imageUris: ["file:///tmp/p.jpg"],
});
assert.equal(note.images.length, 1);
await noteService.updateNote({ id: note.id, pageNumber: 3 });
await assert.rejects(
  noteService.updateNoteWithImages({ note: { id: note.id }, retainedImageIds: [], imageUris: [] }),
  { name: "ValidationError" },
);

await bookService.deleteBook(book.id);
assert.equal(files.size, 0, "cover and note photos are removed with the book");
console.log("services ok");
