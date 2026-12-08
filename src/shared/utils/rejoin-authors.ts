/**
 * The search index stores a book's authors joined by spaces. Given that text with
 * [[ ]] hit markers, put back the ", " between names, using each name's length.
 */
export function rejoinAuthors(marked: string, authors: string[]): string {
  const breaks = new Set<number>();
  let end = 0;
  authors.slice(0, -1).forEach((name) => {
    end += name.length;
    breaks.add(end); // index of the joining space, counting text without markers
    end += 1;
  });

  let out = "";
  let plain = 0;
  for (let i = 0; i < marked.length; i++) {
    const pair = marked.slice(i, i + 2);
    if (pair === "[[" || pair === "]]") {
      out += pair;
      i++;
      continue;
    }
    out += breaks.has(plain) && marked[i] === " " ? ", " : marked[i];
    plain++;
  }
  return out;
}
