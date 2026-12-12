import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { Check } from "lucide-react-native";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AppState, Linking, StyleSheet, View } from "react-native";
import { create } from "zustand";

import { showDialog } from "@/components/Dialog";
import { Sheet, type SheetRef, openSheet } from "@/components/Sheet";
import { AppText, Button } from "@/components/ui";
import type { NewAudioClip } from "@/domain/entities/note_audio";
import { showError } from "@/features/books/book-ui";
import { Pulse } from "@/features/books/components/Pulse";
import { haptics } from "@/features/settings/haptics";
import { discardRecording } from "@/infrastructure/storage/audio-storage";
import { radius } from "@/theme/radius";
import { dotSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { fontFamily, fontSize, lineHeight } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

import { formatDuration } from "./duration";

type Resolve = (clip: NewAudioClip | null) => void;

const useRequest = create(() => ({ resolve: null as Resolve | null }));

/**
 * Records a voice clip in a sheet over the current screen. Resolves to the clip when the user
 * taps Done, or null if they close the sheet or deny the microphone.
 */
export async function recordVoice(): Promise<NewAudioClip | null> {
  try {
    if (!(await requestRecordingPermissionsAsync()).granted) {
      showDialog("Microphone access is off", "Allow it in your device settings to record voice notes.", [
        { text: "Not now", style: "cancel" },
        { text: "Open settings", onPress: () => void Linking.openSettings() },
      ]);
      return null;
    }
  } catch (error) {
    showError(error);
    return null;
  }
  useRequest.getState().resolve?.(null); // one recording at a time
  return new Promise((resolve) => useRequest.setState({ resolve }));
}

// Metering is in dBFS (0 is the loudest). Room noise sits near -50 and speech around -30 to -10,
// so that range fills the bar height.
const QUIET_DB = -50;
const LOUD_DB = -10;
const toLevel = (db: number | undefined) =>
  db === undefined ? 0 : Math.min(1, Math.max(0, (db - QUIET_DB) / (LOUD_DB - QUIET_DB)));
/** Bars in the waveform: one per 100 ms tick, so 4 seconds of history. */
const BARS = 40;
const WAVE_HEIGHT = 56;
const BAR_MIN = 4;

/** Mounted once, at the root. */
export function VoiceRecorderHost() {
  const colors = useColors();
  const ref = useRef<SheetRef>(null);
  const resolve = useRequest((s) => s.resolve);
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 100);
  // The clip Done kept; handed over once the sheet has closed, so the next screen opens after it.
  const kept = useRef<NewAudioClip | null>(null);
  // One bar per metering tick; the newest enters on the right. Each request starts a fresh history.
  const { durationMillis, metering, isRecording } = state;
  const [wave, setWave] = useState({ request: resolve, at: 0, levels: [] as number[] });
  if (wave.request !== resolve) setWave({ request: resolve, at: 0, levels: [] });
  else if (isRecording && durationMillis !== wave.at)
    setWave({ request: resolve, at: durationMillis, levels: [...wave.levels.slice(1 - BARS), toLevel(metering)] });
  const levels = wave.levels;

  useEffect(() => {
    if (!resolve) return;
    kept.current = null;
    openSheet(ref);
    (async () => {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      haptics.progressChanged();
    })().catch((error: unknown) => {
      showError(error);
      ref.current?.dismiss();
    });
  }, [resolve, recorder]);

  const finish = async () => {
    if (!recorder.isRecording) return;
    const durationMs = recorder.getStatus().durationMillis;
    await recorder.stop();
    if (recorder.uri) kept.current = { uri: recorder.uri, durationMs };
    haptics.noteSaved();
    ref.current?.dismiss();
  };

  // Leaving the app ends the recording and keeps it: recording in the background needs a
  // permanent notification, which this app does not want.
  const onAppState = useEffectEvent((next: string) => {
    if (next !== "active") void finish().catch(showError);
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", onAppState);
    return () => sub.remove();
  }, []);

  const close = async () => {
    if (recorder.isRecording) await recorder.stop().catch(() => {});
    // Discarded, or Done failed: nothing will use this file.
    if (!kept.current && recorder.uri) discardRecording(recorder.uri);
    // Playback goes back to the speaker on iOS once recording is off.
    await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    useRequest.getState().resolve?.(kept.current);
    useRequest.setState({ resolve: null });
  };

  // Empty slots on the left until the history fills, so the wave always grows from the right.
  const bars = [...Array<number>(Math.max(0, BARS - levels.length)).fill(0), ...levels];

  return (
    <Sheet ref={ref} title="Voice note" closeButton onDismiss={() => void close()}>
      <View style={styles.body}>
        <View style={styles.status}>
          <Pulse active={isRecording} style={[styles.dot, { backgroundColor: colors.error }]}>
            {null}
          </Pulse>
          <AppText variant="caption" muted>
            {isRecording ? "Recording" : "Starting…"}
          </AppText>
        </View>
        <AppText style={[styles.time, { color: colors.textPrimary }]} accessibilityLabel={`Recorded ${formatDuration(durationMillis)}`}>
          {formatDuration(durationMillis)}
        </AppText>
        <View style={styles.wave} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {bars.map((level, i) => (
            <View
              key={i}
              style={[
                styles.bar,
                {
                  height: BAR_MIN + level * (WAVE_HEIGHT - BAR_MIN),
                  backgroundColor: level > 0 ? colors.primary : colors.border,
                },
              ]}
            />
          ))}
        </View>
        <AppText variant="caption" muted>
          Close to discard
        </AppText>
      </View>
      <Button icon={Check} title="Done" disabled={!state.isRecording} onPress={() => void finish().catch(showError)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: "center", gap: spacing.md, paddingVertical: spacing.lg },
  status: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: dotSize.sm, height: dotSize.sm, borderRadius: radius.full },
  // A line height to match the size, or the digits are clipped at the top and bottom.
  time: {
    fontFamily: fontFamily.app.semibold,
    fontSize: fontSize["5xl"],
    lineHeight: Math.round(fontSize["5xl"] * lineHeight.tight),
    fontVariant: ["tabular-nums"],
  },
  wave: { flexDirection: "row", alignItems: "center", gap: 3, height: WAVE_HEIGHT, alignSelf: "stretch" },
  bar: { flex: 1, borderRadius: radius.full },
});
