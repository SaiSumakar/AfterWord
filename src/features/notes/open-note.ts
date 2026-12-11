import { router } from "expo-router";
import { Camera, PenLine } from "lucide-react-native";

import { pickPhotos } from "@/features/notes/pick-photos";

/** Ways to start a note. Add voice here and every capture entry point offers it. */
export const CAPTURE_MODES = [
  { mode: "text", icon: PenLine, label: "Write a thought" },
  { mode: "photo", icon: Camera, label: "Take a photo" },
] as const;
export type CaptureMode = (typeof CAPTURE_MODES)[number]["mode"];

type NewNote = { bookId?: string; capture?: CaptureMode; photo?: string };

/**
 * `{ id }` opens an existing note, otherwise a new one starts. Photo capture opens the
 * camera first; the editor opens only once a photo is taken, so cancelling stays put.
 */
export async function openNote(params: { id: string } | NewNote) {
  if ("id" in params) return router.push({ pathname: "/notes/[id]", params });
  const { capture, ...rest } = params;
  if (capture === "photo") {
    const [photo] = await pickPhotos("camera");
    if (!photo) return;
    rest.photo = photo;
  }
  router.push({ pathname: "/notes/create", params: rest });
}
