-- Search index (FTS5).
-- All tokenizer / language configuration lives in this file only.
-- To change it later: add a new migration that drops the triggers and tables below,
-- recreates them with the new config, and ends with the same DELETE on `settings`.
-- The app then repopulates the index on next launch (SearchRepository.ensureIndex).

CREATE VIRTUAL TABLE books_fts USING fts5(
  book_id UNINDEXED,
  title,
  authors,
  tokenize = 'unicode61 remove_diacritics 2',
  prefix = '2 3'
);
--> statement-breakpoint
CREATE VIRTUAL TABLE notes_fts USING fts5(
  note_id UNINDEXED,
  title,
  content,
  reference_text,
  tokenize = 'unicode61 remove_diacritics 2',
  prefix = '2 3'
);
--> statement-breakpoint
CREATE TRIGGER books_fts_ai AFTER INSERT ON books BEGIN
  INSERT INTO books_fts(book_id, title, authors)
  VALUES (new.id, new.title, (SELECT group_concat(value, ' ') FROM json_each(new.authors)));
END;
--> statement-breakpoint
CREATE TRIGGER books_fts_ad AFTER DELETE ON books BEGIN
  DELETE FROM books_fts WHERE book_id = old.id;
END;
--> statement-breakpoint
CREATE TRIGGER books_fts_au AFTER UPDATE OF title, authors ON books BEGIN
  DELETE FROM books_fts WHERE book_id = old.id;
  INSERT INTO books_fts(book_id, title, authors)
  VALUES (new.id, new.title, (SELECT group_concat(value, ' ') FROM json_each(new.authors)));
END;
--> statement-breakpoint
-- Notes are indexed by the app (HTML must be converted to text), but removal is
-- handled here so cascade deletes from a book also clean the index.
CREATE TRIGGER notes_fts_ad AFTER DELETE ON notes BEGIN
  DELETE FROM notes_fts WHERE note_id = old.id;
END;
--> statement-breakpoint
-- Marks the index as needing a rebuild; the app repopulates it on next launch.
DELETE FROM settings WHERE key = 'search_index_ready';