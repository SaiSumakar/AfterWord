// Run: node scripts/check-isbn-lookup.mjs
import assert from "node:assert/strict";
import { lookupISBN } from "../src/infrastructure/books/isbn-lookup.ts";

const reply = (google, openLibrary) => {
  globalThis.fetch = async (url) => {
    const body = url.includes("googleapis") ? google : openLibrary;
    if (!body) throw new Error("offline");
    return { ok: true, json: async () => body };
  };
};
process.env.EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY = "test";
const google = (volumeInfo) => ({ items: [{ volumeInfo }] });
const open = { "ISBN:1": { title: "OL", authors: [{ name: "B" }], number_of_pages: 9, cover: { large: "https://c/l.jpg" } } };

// Google wins, Open Library fills gaps, junk is dropped, http becomes https.
reply(google({ title: " G ", pageCount: 0, imageLinks: { thumbnail: "http://g/t?a=1&edge=curl" } }), open);
assert.deepEqual(await lookupISBN("1"), { title: "G", authors: ["B"], totalPages: 9, coverUrl: "https://g/t?a=1" });

reply(null, open);
assert.equal((await lookupISBN("1")).title, "OL");

reply({}, {});
assert.equal(await lookupISBN("1"), null);
console.log("isbn lookup ok");
