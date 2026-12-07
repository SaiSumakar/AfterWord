const DAY = 86_400_000;
const startOfDay = (date: Date) => new Date(date).setHours(0, 0, 0, 0);

/** "today", "3 days ago", "2 weeks ago"… counted in calendar days. */
export function ago(date: Date, now = new Date()) {
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 730) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}

/**
 * Up to `count` notes for today: the same all day, others tomorrow. Older notes
 * and different books come first; today's notes only fill a gap.
 */
export function pickDailyNotes<T extends { bookId: string; createdAt: Date }>(notes: T[], count = 3, now = new Date()) {
  const today = startOfDay(now);
  const sorted = [...notes].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const older = sorted.filter((note) => startOfDay(note.createdAt) < today);
  const pool = older.length >= count ? older : sorted;
  if (!pool.length) return [];

  // Shuffled with a seed from the date, so the order holds all day and differs tomorrow.
  let seed = Math.round(today / DAY);
  const random = () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
  const rotated = [...pool];
  for (let i = rotated.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rotated[i], rotated[j]] = [rotated[j], rotated[i]];
  }
  const picked: T[] = [];
  for (const note of rotated) {
    if (picked.length < count && !picked.some((p) => p.bookId === note.bookId)) picked.push(note);
  }
  for (const note of rotated) {
    if (picked.length < count && !picked.includes(note)) picked.push(note);
  }
  return picked;
}
