import { type AudioPlayer, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Pause, Play, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { radius } from "@/theme/radius";
import { buttonSize, iconSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

import { formatDuration } from "./duration";

// Only one clip plays at a time: starting one pauses the last.
let playing: AudioPlayer | null = null;

/** A voice clip with play/pause, a tap-to-seek bar and its length. */
export function VoiceCard({ uri, durationMs, onRemove }: { uri: string; durationMs: number; onRemove?: () => void }) {
  const colors = useColors();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const [barWidth, setBarWidth] = useState(0);
  // The stored length is known before the file loads.
  const total = status.duration > 0 ? status.duration * 1000 : durationMs;
  const progress = total > 0 ? Math.min(1, (status.currentTime * 1000) / total) : 0;

  useEffect(() => {
    // Pause first: on Android the player still wants to play after the end, so seeking alone replays it.
    if (status.didJustFinish) {
      player.pause();
      void player.seekTo(0);
    }
  }, [status.didJustFinish, player]);
  useEffect(
    () => () => {
      if (playing === player) playing = null;
    },
    [player],
  );

  const toggle = () => {
    if (status.playing) return player.pause();
    if (playing && playing !== player) playing.pause();
    playing = player;
    player.play();
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surfaceSecondary }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={status.playing ? "Pause voice note" : "Play voice note"}
        onPress={toggle}
        style={[styles.play, { backgroundColor: colors.primary }]}
      >
        {status.playing ? (
          <Pause size={iconSize.md} color={colors.textInverse} />
        ) : (
          <Play size={iconSize.md} color={colors.textInverse} />
        )}
      </Pressable>
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel="Position"
        accessibilityValue={{ text: `${formatDuration(status.currentTime * 1000)} of ${formatDuration(total)}` }}
        hitSlop={spacing.sm}
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        // Seek to the tap's share of the bar's width.
        onPress={(e) => {
          if (barWidth > 0) void player.seekTo((Math.min(Math.max(e.nativeEvent.locationX / barWidth, 0), 1) * total) / 1000);
        }}
        style={styles.flex}
      >
        <View style={[styles.track, { backgroundColor: colors.border }]}>
          <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: colors.primary }]} />
        </View>
      </Pressable>
      <AppText variant="caption" muted style={styles.time}>
        {status.playing || status.currentTime > 0 ? formatDuration(status.currentTime * 1000) : formatDuration(total)}
      </AppText>
      {onRemove && (
        <Pressable accessibilityRole="button" accessibilityLabel="Remove voice note" hitSlop={spacing.sm} onPress={onRemove}>
          <X size={iconSize.sm} color={colors.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.sm, borderRadius: radius.md },
  play: { width: buttonSize.sm, height: buttonSize.sm, borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1, paddingVertical: spacing.sm },
  track: { height: spacing.xs, borderRadius: radius.full, overflow: "hidden" },
  fill: { height: "100%" },
  time: { fontVariant: ["tabular-nums"] },
});
