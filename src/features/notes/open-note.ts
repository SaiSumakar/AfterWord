import { router } from "expo-router";
import type { ComponentRef, RefObject } from "react";
import type { View } from "react-native";

/**
 * Opens the editor so it expands out of the pressed element.
 * `params` is `{ id }` for an existing note, `{ bookId }` for a new one.
 */
export function openNote(
  origin: RefObject<ComponentRef<typeof View> | null>,
  params: { id: string } | { bookId?: string },
) {
  const go = (x?: number, y?: number, width?: number, height?: number) => {
    const rect = { x, y, width, height };
    if ("id" in params) {
      router.push({ pathname: "/notes/[id]", params: { ...rect, ...params } });
    } else {
      router.push({ pathname: "/notes/create", params: { ...rect, ...params } });
    }
  };
  if (origin.current) origin.current.measureInWindow(go);
  else go();
}
