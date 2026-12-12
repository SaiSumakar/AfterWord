import { router } from "expo-router";
import { ChevronRight, Keyboard as KeyboardIcon, Plus, ScanBarcode } from "lucide-react-native";
import { useRef } from "react";
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";

import { Sheet, SheetRow, type SheetRef, openSheet } from "@/components/Sheet";
import { AppText, Button, EmptyState, Fab, Header, Screen, SettingsButton, useFabSpace } from "@/components/ui";
import type { BookStatus } from "@/domain/entities/book";
import { STATUS_LABELS } from "@/features/books/book-ui";
import { useBooks } from "@/features/books/hooks/useBooks";
import { openScanner } from "@/features/books/open-scanner";
import { BookItem } from "@/features/library/components/BookItem";
import { pressed as pressFeedback } from "@/theme/motion";
import { iconSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

/** Shelves top to bottom: what you're reading now, what's next, what you've read. */
export const SHELVES: BookStatus[] = ["CURRENTLY_READING", "WANT_TO_READ", "FINISHED"];

/** Covers a shelf row shows at once; the part-cover after them hints that the row swipes. */
const COVERS_IN_VIEW = 3.4;
/** Past this many books a shelf offers "See all". */
const SEE_ALL_AFTER = 3;

export default function LibraryScreen() {
  const { books } = useBooks();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const addSheet = useRef<SheetRef>(null);
  const fabSpace = useFabSpace();
  const tileWidth = Math.floor((width - spacing.base - spacing.md * 3) / COVERS_IN_VIEW);

  return (
    <Screen>
      <Header title="Library" right={<SettingsButton />} />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: fabSpace }]}>
        {books.length === 0 && (
          <EmptyState logo title="Your shelf is empty">
            <Button title="Add your first book" onPress={() => openSheet(addSheet)} />
          </EmptyState>
        )}
        {SHELVES.map((status) => {
          const shelf = books.filter((book) => book.status === status);
          // An empty shelf is left out rather than shown with nothing on it.
          if (!shelf.length) return null;
          return (
            <View key={status} style={styles.shelf}>
              <View style={styles.shelfHead}>
                <AppText variant="label" muted>
                  {STATUS_LABELS[status]}
                </AppText>
                <AppText variant="label" style={[styles.count, { color: colors.textTertiary }]}>
                  {shelf.length}
                </AppText>
                <View style={styles.flex} />
                {shelf.length > SEE_ALL_AFTER && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`See all ${shelf.length} ${STATUS_LABELS[status]} books`}
                    hitSlop={spacing.md}
                    onPress={() => router.push({ pathname: "/books/shelf", params: { status } })}
                    style={({ pressed }) => [styles.seeAll, pressed && pressFeedback.dim]}
                  >
                    <AppText variant="label" style={{ color: colors.primaryText }}>
                      See all
                    </AppText>
                    <ChevronRight size={iconSize.sm} color={colors.primaryText} />
                  </Pressable>
                )}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
                {shelf.map((book) => (
                  <BookItem key={book.id} book={book} width={tileWidth} />
                ))}
              </ScrollView>
            </View>
          );
        })}
      </ScrollView>

      <Fab icon={Plus} label="Add book" onPress={() => openSheet(addSheet)} />
      <Sheet ref={addSheet} title="Add a book">
        <SheetRow icon={ScanBarcode} label="Scan ISBN barcode" onPress={() => addSheet.current?.dismiss(openScanner)} />
        <SheetRow icon={KeyboardIcon} label="Enter manually" onPress={() => addSheet.current?.dismiss(() => router.push("/books/add"))} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingTop: spacing.sm, gap: spacing["2xl"] },
  shelf: { gap: spacing.md },
  shelfHead: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm, paddingHorizontal: spacing.base },
  count: { fontVariant: ["tabular-nums"] },
  seeAll: { flexDirection: "row", alignItems: "center", gap: spacing.xxs, alignSelf: "center" },
  row: { gap: spacing.md, paddingHorizontal: spacing.base, alignItems: "flex-start" },
});
