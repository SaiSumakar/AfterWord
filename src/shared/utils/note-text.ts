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
