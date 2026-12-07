// Saves that are still running after their editor closed, by note id.
const pending = new Map<string, Promise<void>>();

export const pendingSave = (id?: string) => (id ? pending.get(id) : undefined);

export function trackSave(id: string, save: Promise<void>) {
  const settled: Promise<void> = save
    .catch(() => {}) // reported by the caller
    .then(() => {
      if (pending.get(id) === settled) pending.delete(id);
    });
  pending.set(id, settled);
}
