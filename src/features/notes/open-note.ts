import { router } from "expo-router";
import { Camera, Mic, PenLine } from "lucide-react-native";

import { pickPhotos } from "@/features/notes/pick-photos";
import { recordVoice } from "@/features/notes/voice/VoiceRecorder";

/** Ways to start a note. A mode added here appears at every capture entry point. */
export const CAPTURE_MODES = [
  { mode: "text", icon: PenLine, label: "Write a thought" },
  { mode: "photo", icon: Camera, label: "Take a photo" },
  { mode: "voice", icon: Mic, label: "Record a voice note" },
] as const;
export type CaptureMode = (typeof CAPTURE_MODES)[number]["mode"];

type NewNote = {
  bookId?: string;
  capture?: CaptureMode;
  photo?: string;
  /** A recorded clip's file and its length in milliseconds (route params are strings). */
  audio?: string;
  audioMs?: string;
};

/**
 * `{ id }` opens an existing note, otherwise a new one starts. Photo and voice capture open the
 * camera or recorder first; the editor opens only once something is kept, so cancelling stays put.
 */
export async function openNote(params: { id: string } | NewNote) {
  if ("id" in params) return router.push({ pathname: "/notes/[id]", params });
  const { capture, ...rest } = params;
  if (capture === "photo") {
    const [photo] = await pickPhotos("camera");
    if (!photo) return;
    rest.photo = photo;
  }
  if (capture === "voice") {
    const clip = await recordVoice();
    if (!clip) return;
    rest.audio = clip.uri;
    rest.audioMs = String(clip.durationMs);
  }
  router.push({ pathname: "/notes/create", params: rest });
}
