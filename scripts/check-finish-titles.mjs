// Run: node scripts/check-finish-titles.mjs
import assert from "node:assert/strict";
import { FINISH_TITLES, finishTitle, pickFinishTitle } from "../src/features/books/finish-titles.ts";

const n = FINISH_TITLES.length;
assert.ok(n >= 3, "enough titles to rotate");
assert.ok(FINISH_TITLES.every((t) => t.includes("{title}")), "every title names the book");

// Every possible random value, for every possible last title.
const randoms = Array.from({ length: 1000 }, (_, i) => i / 1000);
for (let last = 0; last < n; last++) {
  const picks = new Set(randoms.map((r) => pickFinishTitle(last, () => r)));
  assert.ok(!picks.has(last), `never repeats title ${last}`);
  assert.equal(picks.size, n - 1, `every other title can come after ${last}`);
}

// No usable last title: any title can come up.
for (const last of [null, -1, n, 1.5, Number.NaN]) {
  assert.equal(new Set(randoms.map((r) => pickFinishTitle(last, () => r))).size, n, `any title when last is ${last}`);
}

// A long random run never repeats back to back.
let last = null;
for (let i = 0; i < 500; i++) {
  const next = pickFinishTitle(last);
  assert.notEqual(next, last);
  last = next;
}

assert.equal(finishTitle(0, "Dune"), FINISH_TITLES[0].replace("{title}", "Dune"));
console.log("finish titles ok");
