import { router } from "expo-router";

/** `{ id }` opens an existing note, `{ bookId }` starts a new one. */
export function openNote(params: { id: string } | { bookId?: string }) {
  if ("id" in params) router.push({ pathname: "/notes/[id]", params });
  else router.push({ pathname: "/notes/create", params });
}
