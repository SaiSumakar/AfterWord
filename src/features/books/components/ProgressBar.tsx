import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import { radius } from "@/theme/radius";
import { borderWidth, progressTrackHeight } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

/**
 * `compact` drops the page label, for small covers; `right` is shown opposite it.
 * `notePages` marks where notes were taken with a dot on the track.
 */
export function ProgressBar({
  book,
  compact,
  right,
  notePages,
}: {
  book: Book;
  compact?: boolean;
  right?: ReactNode;
  notePages?: (number | null)[];
}) {
  const colors = useColors();
  const { currentPage, totalPages } = book;
  const dots = totalPages
    ? [...new Set(notePages)].filter((page): page is number => !!page && page <= totalPages)
    : [];
  return (
    <View style={styles.wrap}>
      {!!totalPages && (
        <View style={styles.trackRow}>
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
          {/* Decorative: the page label already says where the reader is. */}
          {dots.map((page) => (
            <View
              key={page}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.dot,
                { left: `${(page / totalPages) * 100}%`, backgroundColor: colors.background, borderColor: colors.primary },
              ]}
            />
          ))}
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
          {typeof right === "string" ? (
            <AppText variant="bodySmall" muted numberOfLines={1} style={styles.right}>
              {right}
            </AppText>
          ) : (
            right
          )}
        </View>
      )}
    </View>
  );
}

// A little taller than the track, so dots read on both the filled and empty parts.
const DOT_SIZE = progressTrackHeight + 4;

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  labels: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  right: { flexShrink: 1, textAlign: "right" },
  trackRow: { justifyContent: "center" },
  track: { height: progressTrackHeight, borderRadius: radius.full, overflow: "hidden" },
  dot: {
    position: "absolute",
    width: DOT_SIZE,
    height: DOT_SIZE,
    marginLeft: -DOT_SIZE / 2,
    borderRadius: radius.full,
    borderWidth: borderWidth.medium,
  },
  fill: { height: "100%" },
});
