// Run: node scripts/check-masonry.mjs
import assert from "node:assert/strict";
import { balanceColumns, estimateLines } from "../src/features/notes/masonry.ts";

// One tall card on the left: the next three short ones all go right.
assert.deepEqual(balanceColumns([300, 100, 100, 100], (h) => h), [[300], [100, 100, 100]]);
// Equal heights alternate, starting left.
assert.deepEqual(balanceColumns([1, 1, 1, 1], (h) => h), [[1, 1], [1, 1]]);
assert.deepEqual(balanceColumns([], (h) => h), [[], []]);

assert.equal(estimateLines("", 100, 10), 1);
assert.equal(estimateLines("a".repeat(40), 100, 10), 2); // 20 per line
assert.equal(estimateLines("a\nb", 100, 10), 2);

console.log("masonry ok");
