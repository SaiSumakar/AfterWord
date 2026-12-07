// Run: node scripts/check-page-progress.mjs
import assert from "node:assert/strict";
import { pageProgress } from "../src/features/books/page-progress.ts";

const waiting = { totalPages: 100, status: "WANT_TO_READ" };
for (const bad of ["", "101", "-1", "1.5", "abc"]) assert.ok(pageProgress(bad, waiting).error, bad);
assert.deepEqual(pageProgress("0", waiting), { page: 0, startReading: false, askFinished: false });
assert.deepEqual(pageProgress("100", waiting), { page: 100, startReading: true, askFinished: true });
assert.equal(pageProgress("100", { totalPages: 100, status: "FINISHED" }).askFinished, false);
assert.equal(pageProgress("999", { totalPages: null, status: "CURRENTLY_READING" }).askFinished, false);
console.log("page progress ok");
