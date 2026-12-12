// No imports: scripts/check-masonry.mjs runs this file directly in node.

/**
 * Splits items into two columns, each going to the column that is shorter so far,
 * so the columns end close together. Order within each column is kept.
 */
export function balanceColumns<T>(items: T[], height: (item: T) => number): [T[], T[]] {
  const columns: [T[], T[]] = [[], []];
  const used = [0, 0];
  for (const item of items) {
    const column = used[1] < used[0] ? 1 : 0;
    columns[column].push(item);
    used[column] += height(item);
  }
  return columns;
}

/** Roughly how many lines `text` wraps to at `width`, for a font of `fontSize`. */
export function estimateLines(text: string, width: number, fontSize: number): number {
  // shortcut: average glyph width of half the font size; good enough to balance columns.
  const perLine = Math.max(1, Math.floor(width / (fontSize * 0.5)));
  return text.split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / perLine)), 0);
}
