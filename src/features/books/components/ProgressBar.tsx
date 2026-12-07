import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import { radius } from "@/theme/radius";
import { useColors } from "@/theme/useColors";

export function ProgressBar({ book }: { book: Book }) {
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
                width: `${(currentPage / totalPages) * 100}%`,
              },
            ]}
          />
        </View>
      )}
      <AppText variant="bodySmall" muted>
        {totalPages ? `Page ${currentPage} of ${totalPages}` : `Page ${currentPage}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  track: { height: 6, borderRadius: radius.full, overflow: "hidden" },
  fill: { height: "100%" },
});
