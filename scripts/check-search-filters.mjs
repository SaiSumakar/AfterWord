// Self-check: node scripts/check-search-filters.mjs
import assert from "node:assert/strict";

import { NO_FILTERS, effectiveSort, filterCount, isFiltered, showsBooks, showsNotes } from "../src/domain/search-filters.ts";

const book = { ...NO_FILTERS, bookId: "b1" };

assert.equal(isFiltered(NO_FILTERS), false);
assert.equal(isFiltered({ ...NO_FILTERS, show: "summaries" }), true);
assert.equal(isFiltered(book), true);

assert.equal(showsBooks(NO_FILTERS), true);
assert.equal(showsBooks(book), false);
assert.equal(showsBooks({ ...NO_FILTERS, show: "notes" }), false);
assert.equal(showsNotes({ ...NO_FILTERS, show: "books" }), false);

assert.equal(effectiveSort(NO_FILTERS, true), "best");
assert.equal(effectiveSort(NO_FILTERS, false), "newest");
assert.equal(effectiveSort({ ...NO_FILTERS, sort: "best" }, false), "newest");
assert.equal(effectiveSort({ ...NO_FILTERS, sort: "oldest" }, true), "oldest");

assert.equal(filterCount({ ...book, tagIds: ["t1", "t2"], hasQuote: true, show: "notes" }), 5);

console.log("search-filters: ok");
