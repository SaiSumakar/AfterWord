/** Headings for the summary sheet when a book is finished. `{title}` is the book's title. */
export const FINISH_TITLES = [
  "You finished “{title}”!",
  "That's a wrap on “{title}”",
  "Last page turned: “{title}”",
  "Well read! “{title}” is done",
  "Another one for the shelf: “{title}”",
  "“{title}”, start to finish",
];

/**
 * A random title index that is never `last`, so the same heading does not come twice in a row.
 * `random` returns a number in [0, 1), like Math.random.
 */
export function pickFinishTitle(last: number | null, random: () => number = Math.random): number {
  const hasLast = last !== null && Number.isInteger(last) && last >= 0 && last < FINISH_TITLES.length;
  if (!hasLast) return Math.floor(random() * FINISH_TITLES.length);
  // Pick among the others, then step over the last one.
  const pick = Math.floor(random() * (FINISH_TITLES.length - 1));
  return pick >= last ? pick + 1 : pick;
}

export const finishTitle = (index: number, bookTitle: string) =>
  FINISH_TITLES[index].replace("{title}", bookTitle);
