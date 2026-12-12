// The note editor is plain text; the database stores HTML (one <p> per line).
export function textToHtml(text: string): string | null {
  if (!text.trim()) return null;
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .split("\n")
    .map((line) => `<p>${line}</p>`)
    .join("");
}

/** Inverse of textToHtml. Unlike htmlToText, keeps line breaks. */
export function htmlToPlain(html: string | null): string {
  return (html ?? "")
    .replace(/<\/p>\s*<p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

// A note has one reference_text column. Several quotes share it, split by the
// ASCII record separator, which cannot be typed on a keyboard.
const QUOTE_SEPARATOR = "\u001E";

export function joinQuotes(quotes: string[]): string {
  return quotes.map((quote) => quote.trim()).filter(Boolean).join(QUOTE_SEPARATOR);
}

export function splitQuotes(referenceText: string | null): string[] {
  return referenceText ? referenceText.split(QUOTE_SEPARATOR) : [];
}

/** A page as shown on cards and in lists: "p98". */
export const pageLabel = (page: number) => `p${page}`;
