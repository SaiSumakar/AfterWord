// Run: node scripts/check-note-text.mjs
import assert from "node:assert/strict";

import { htmlToPlain, joinQuotes, splitQuotes, textToHtml } from "../src/shared/utils/note-text.ts";

for (const text of ["one", "a\n\nb", "  indented", "x < y && y > z", "&lt;p&gt;"]) {
  assert.equal(htmlToPlain(textToHtml(text)), text);
}
assert.equal(textToHtml("  \n "), null);
const quotes = ["first\n\nstill first", "second"];
assert.deepEqual(splitQuotes(joinQuotes([...quotes, "  "])), quotes);
assert.deepEqual(splitQuotes(joinQuotes([""])), []);
console.log("note-text ok");
