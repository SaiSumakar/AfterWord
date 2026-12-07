export interface FoundBook {
  title?: string;
  authors?: string[];
  totalPages?: number;
  coverUrl?: string;
}

const FIELDS = ["title", "authors", "totalPages", "coverUrl"] as const;

/** Keep only usable values: the responses are not trusted. */
function clean(title: unknown, authors: unknown, pages: unknown, cover: unknown): FoundBook {
  const book: FoundBook = {};
  if (typeof title === "string" && title.trim()) book.title = title.trim();
  const names = Array.isArray(authors)
    ? authors.filter((name): name is string => typeof name === "string" && !!name.trim())
    : [];
  if (names.length) book.authors = names;
  if (Number.isInteger(pages) && (pages as number) > 0) book.totalPages = pages as number;
  // Google returns http links, which iOS and Android block.
  if (typeof cover === "string" && /^https?:\/\//.test(cover)) {
    book.coverUrl = cover.replace(/^http:/, "https:").replace("&edge=curl", "");
  }
  return book;
}

async function getJson(url: string): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fromGoogle(isbn: string): Promise<FoundBook> {
  const key = process.env.EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY;
  if (!key) return {};
  const json = await getJson(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&key=${key}`);
  const info = json?.items?.[0]?.volumeInfo;
  return clean(info?.title, info?.authors, info?.pageCount, info?.imageLinks?.thumbnail);
}

async function fromOpenLibrary(isbn: string): Promise<FoundBook> {
  const json = await getJson(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
  const info = json?.[`ISBN:${isbn}`];
  return clean(
    info?.title,
    Array.isArray(info?.authors) ? info.authors.map((author: any) => author?.name) : null,
    info?.number_of_pages,
    info?.cover?.large,
  );
}

/** Google Books first; Open Library fills whatever is missing. Null when neither knows the book. */
export async function lookupISBN(isbn: string): Promise<FoundBook | null> {
  let book = await fromGoogle(isbn);
  if (FIELDS.some((field) => !book[field])) book = { ...(await fromOpenLibrary(isbn)), ...book };
  return Object.keys(book).length ? book : null;
}
