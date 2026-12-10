// Run: node scripts/check-backup.mjs  (real importer, real schema in an in-memory SQLite)
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import ts from "typescript";

const src = new URL("../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    // Extensionless relative imports inside src/ are .ts files.
    if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts")) {
      const url = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(url)) return { url: url.href, shortCircuit: true };
    }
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

const { parseBackup, restoreBackup, imageFileNames, BACKUP_FORMAT, BACKUP_VERSION } = await import(
  "@/infrastructure/backup/backup-importer"
);
const { BACKUP_TABLES } = await import("@/domain/repositories/backup.repository");

// A database with the app's real schema, behind the expo-sqlite methods the importer uses.
const migrations = new URL("../src/infrastructure/database/migrations/", import.meta.url);
function freshDb() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const dir of readdirSync(migrations, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
    for (const stmt of readFileSync(new URL(`${dir}/migration.sql`, migrations), "utf8").split("--> statement-breakpoint")) {
      if (stmt.trim()) db.exec(stmt);
    }
  }
  return {
    raw: db,
    getAllAsync: async (sql, params = []) => db.prepare(sql).all(...params).map((r) => ({ ...r })),
    getFirstAsync: async (sql, params = []) => {
      const row = db.prepare(sql).get(...params);
      return row ? { ...row } : null;
    },
    runAsync: async (sql, params = []) => ({ changes: Number(db.prepare(sql).run(...params).changes) }),
  };
}

// Same as SQLiteBackupRepository.restore, with a real transaction.
async function restore(db, data) {
  db.raw.exec("BEGIN");
  try {
    const result = await restoreBackup(db, data);
    db.raw.exec("COMMIT");
    return result;
  } catch (error) {
    db.raw.exec("ROLLBACK");
    throw error;
  }
}

// Same as SQLiteBackupRepository.dump, then through JSON like the real file.
async function dump(db) {
  const data = { meta: { format: BACKUP_FORMAT, version: BACKUP_VERSION, createdAt: Date.now() } };
  for (const t of BACKUP_TABLES) data[t] = await db.getAllAsync(`SELECT * FROM "${t}"`);
  data.settings = data.settings.filter((r) => !["search_index_ready", "last_backup_at"].includes(r.key));
  return JSON.parse(JSON.stringify(data));
}

const seed = (db, { bookId = "b1", isbn = "9780000000001", tagId = "t1" } = {}) => {
  db.raw.exec(`
    INSERT INTO books (id, title, authors, isbn, cover_image_uri, status) VALUES ('${bookId}', 'Dune', '["Frank Herbert"]', '${isbn}', 'cover-1.jpg', 'FINISHED');
    INSERT INTO tags (id, name, color) VALUES ('${tagId}', 'ideas', '#aabbcc');
  `);
};

// --- Round trip into an empty database -------------------------------------
const a = freshDb();
seed(a);
a.raw.exec(`
  INSERT INTO notes (id, book_id, title, content, page_number, reference_text) VALUES ('n1', 'b1', 'Fear', '<p>Fear is the mind-killer</p>', 12, 'quote');
  INSERT INTO note_tags (note_id, tag_id) VALUES ('n1', 't1');
  INSERT INTO note_images (id, note_id, file_name, file_size, mime_type) VALUES ('i1', 'n1', 'img-1.jpg', 100, 'image/jpeg');
  INSERT INTO settings (key, value) VALUES ('theme', 'dark');
  INSERT INTO settings (key, value) VALUES ('search_index_ready', '1');
  INSERT INTO settings (key, value) VALUES ('last_backup_at', '123');
`);
const backup = await dump(a);
assert.ok(!backup.settings.some((r) => r.key === "search_index_ready"), "device settings not exported");

const data = parseBackup(backup);
const b = freshDb();
b.raw.exec(`INSERT INTO settings (key, value) VALUES ('search_index_ready', '1')`);
const first = await restore(b, data);
assert.deepEqual(first.added, { books: 1, tags: 1, notes: 1, note_tags: 1, note_images: 1, settings: 1 });
for (const t of ["books", "tags", "notes", "note_tags", "note_images"]) {
  assert.deepEqual(await b.getAllAsync(`SELECT * FROM "${t}"`), await a.getAllAsync(`SELECT * FROM "${t}"`), `${t} identical`);
}
assert.equal(await b.getFirstAsync(`SELECT 1 FROM settings WHERE key = 'search_index_ready'`), null, "search index marked for rebuild");

// --- Importing again adds nothing -------------------------------------------
const again = await restore(b, parseBackup(backup));
assert.ok(Object.values(again.added).every((n) => n === 0), "second import adds nothing");

// --- Existing tag name / ISBN: matched, and references remapped -------------
const c = freshDb();
seed(c, { bookId: "local-book", tagId: "local-tag" });
c.raw.exec(`INSERT INTO settings (key, value) VALUES ('theme', 'light')`);
const merged = await restore(c, parseBackup(backup));
assert.equal(merged.added.books, 0);
assert.equal(merged.added.tags, 0);
assert.deepEqual(await c.getFirstAsync(`SELECT book_id FROM notes WHERE id = 'n1'`), { book_id: "local-book" });
assert.deepEqual(await c.getFirstAsync(`SELECT tag_id FROM note_tags WHERE note_id = 'n1'`), { tag_id: "local-tag" });
assert.deepEqual(await c.getFirstAsync(`SELECT value FROM settings WHERE key = 'theme'`), { value: "light" }, "current preference wins");

// --- An existing note is left as it is ---------------------------------------
const d = freshDb();
seed(d);
d.raw.exec(`INSERT INTO notes (id, book_id, content) VALUES ('n1', 'b1', 'edited here')`);
const kept = await restore(d, parseBackup(backup));
assert.equal(kept.added.note_tags + kept.added.note_images, 0, "no tags or images added to an existing note");
assert.deepEqual(await d.getFirstAsync(`SELECT content FROM notes WHERE id = 'n1'`), { content: "edited here" });

// --- A failure rolls everything back ----------------------------------------
const broken = parseBackup(backup);
broken.notes.push({ ...broken.notes[0], id: "n2", book_id: "no-such-book" });
const e = freshDb();
await assert.rejects(restore(e, broken));
assert.equal((await e.getAllAsync(`SELECT * FROM books`)).length, 0, "rolled back");

// --- Files that must be refused ---------------------------------------------
const copy = () => JSON.parse(JSON.stringify(backup));
assert.throws(() => parseBackup(null), /not an AfterWord backup/);
assert.throws(() => parseBackup({ ...copy(), meta: { format: "other", version: 1 } }), /not an AfterWord backup/);
assert.throws(() => parseBackup({ ...copy(), meta: { format: BACKUP_FORMAT, version: BACKUP_VERSION + 1 } }), /newer version/);
const noTable = copy();
delete noTable.tags;
assert.throws(() => parseBackup(noTable), /damaged/);
const objectValue = copy();
objectValue.notes[0].content = { html: "x" };
assert.throws(() => parseBackup(objectValue), /damaged/);
for (const name of ["../evil.jpg", ".hidden", "a/b.jpg", ""]) {
  const unsafe = copy();
  unsafe.note_images[0].file_name = name;
  assert.throws(() => parseBackup(unsafe), /damaged/, `refuses file name "${name}"`);
}
const webCover = copy();
webCover.books[0].cover_image_uri = "https://example.com/c.jpg";
assert.deepEqual(imageFileNames(parseBackup(webCover)), ["img-1.jpg"], "web covers are not files");
assert.deepEqual(imageFileNames(parseBackup(copy())).sort(), ["cover-1.jpg", "img-1.jpg"]);

console.log("backup ok");
