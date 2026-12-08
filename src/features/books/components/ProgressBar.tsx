import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import { radius } from "@/theme/radius";
import { progressTrackHeight } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

/** `compact` drops the page label, for small covers; `right` is shown opposite it. */
export function ProgressBar({ book, compact, right }: { book: Book; compact?: boolean; right?: string }) {
  const colors = useColors();
  const { currentPage, totalPages } = book;
  return (
    <View style={styles.wrap}>
      {!!totalPages && (
        <View style={[styles.track, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.fill,
              {
                backgroundColor: colors.primary,
                width: `${Math.min(currentPage / totalPages, 1) * 100}%`,
              },
            ]}
          />
        </View>
      )}
      {!compact && (
        <View style={styles.labels}>
          <AppText variant="bodySmall" muted>
            {currentPage === 0
              ? totalPages
                ? `Not started · ${totalPages} pages`
                : "Not started"
              : totalPages
                ? `Page ${currentPage} of ${totalPages}`
                : `Page ${currentPage}`}
          </AppText>
          {!!right && (
            <AppText variant="bodySmall" muted numberOfLines={1} style={styles.right}>
              {right}
            </AppText>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  labels: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  right: { flexShrink: 1, textAlign: "right" },
  track: { height: progressTrackHeight, borderRadius: radius.full, overflow: "hidden" },
  fill: { height: "100%" },
});
