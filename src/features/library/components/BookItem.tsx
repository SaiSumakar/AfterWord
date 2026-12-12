import { router } from "expo-router";
import { Pressable, StyleSheet, View, type DimensionValue } from "react-native";

import { AppText } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import { BookCover } from "@/features/books/components/BookCover";
import { pressed as pressFeedback } from "@/theme/motion";
import { bookCoverWidth } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";

/** A book in the library: a cover tile `width` wide, or with `row`, a list row. Opens the book. */
export function BookItem({ book, width, row }: { book: Book; width?: DimensionValue; row?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${book.title}, ${book.authors.join(", ")}`}
      onPress={() => router.push({ pathname: "/books/[id]", params: { id: book.id } })}
      style={({ pressed }) => [row ? styles.row : [styles.tile, { width }], pressed && (row ? pressFeedback.dim : pressFeedback.shrink)]}
    >
      <BookCover title={book.title} cover={book.coverImageUri} width={row ? bookCoverWidth.sm : "100%"} />
      <View style={row ? styles.rowText : styles.tileText}>
        <AppText variant="bodySmall" numberOfLines={2}>
          {book.title}
        </AppText>
        <AppText variant="caption" muted numberOfLines={1}>
          {book.authors.join(", ")}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { gap: spacing.sm },
  tileText: { gap: spacing.xxs },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  rowText: { flex: 1, gap: spacing.xxs },
});
