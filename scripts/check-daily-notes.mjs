// Run: node scripts/check-daily-notes.mjs
import assert from "node:assert/strict";
import { ago, pickDailyNotes } from "../src/features/home/daily-notes.ts";

const now = new Date(2026, 11, 8, 9);
const daysAgo = (n, hour = 12) => new Date(2026, 11, 8 - n, hour);
assert.equal(ago(daysAgo(0, 1), now), "today");
assert.equal(ago(daysAgo(1, 23), now), "yesterday");
assert.equal(ago(daysAgo(5), now), "5 days ago");
assert.equal(ago(daysAgo(21), now), "3 weeks ago");
assert.equal(ago(daysAgo(90), now), "3 months ago");
assert.equal(ago(daysAgo(800), now), "2 years ago");

const note = (id, bookId, days) => ({ id, bookId, createdAt: daysAgo(days) });
const notes = [note(1, "a", 30), note(2, "a", 20), note(3, "a", 10), note(4, "b", 9), note(5, "c", 8), note(6, "d", 0)];

const picked = pickDailyNotes(notes, 3, now);
assert.equal(picked.length, 3);
assert.equal(new Set(picked.map((n) => n.bookId)).size, 3, "different books first");
assert.ok(!picked.some((n) => n.id === 6), "today's note skipped when there are enough others");
assert.deepEqual(pickDailyNotes(notes, 3, now), picked, "same all day");
const week = Array.from({ length: 7 }, (_, d) =>
  pickDailyNotes(notes, 3, new Date(2026, 11, 9 + d, 9)).map((n) => n.id).sort().join());
assert.ok(new Set(week).size >= 3, `varies across the week: ${week}`);

assert.deepEqual(pickDailyNotes([note(6, "d", 0)], 3, now).map((n) => n.id), [6], "fills with today's note");
assert.deepEqual(pickDailyNotes([], 3, now), []);
console.log("daily notes ok");
