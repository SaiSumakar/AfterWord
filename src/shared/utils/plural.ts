/** "1 note", "3 notes". */
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
