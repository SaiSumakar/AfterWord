// Run: node scripts/check-note-text.mjs
import assert from "node:assert/strict";

import { htmlToPlain, textToHtml } from "../src/shared/utils/note-text.ts";

for (const text of ["one", "a\n\nb", "  indented", "x < y && y > z", "&lt;p&gt;"]) {
  assert.equal(htmlToPlain(textToHtml(text)), text);
}
assert.equal(textToHtml("  \n "), null);
console.log("note-text ok");
