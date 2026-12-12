import { useLocalSearchParams } from "expo-router";
import { LayoutGrid, List } from "lucide-react-native";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BackButton, EmptyState, Header, IconButton, Screen } from "@/components/ui";
import type { BookStatus } from "@/domain/entities/book";
import { showError, STATUS_LABELS } from "@/features/books/book-ui";
import { useBooks } from "@/features/books/hooks/useBooks";
import { BookItem } from "@/features/library/components/BookItem";
import { useSettingsStore } from "@/features/settings/stores/settings.store";
import { libraryGrid } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";

/** Every book on one shelf, as a grid or a list. Opened from a shelf's "See all". */
export default function ShelfScreen() {
  const { status } = useLocalSearchParams<{ status: BookStatus }>();
  const { books } = useBooks();
  const insets = useSafeAreaInsets();
  const view = useSettingsStore((state) => state.libraryView);
  const setView = useSettingsStore((state) => state.setLibraryView);
  const grid = view === "grid";
  const shelf = books.filter((book) => book.status === status);

  return (
    <Screen>
      <Header
        left={<BackButton />}
        title={STATUS_LABELS[status] ?? "Books"}
        right={
          <IconButton
            icon={grid ? List : LayoutGrid}
            label={grid ? "Show as list" : "Show as grid"}
            onPress={() => setView(grid ? "list" : "grid").catch(showError)}
          />
        }
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}>
        {shelf.length === 0 && <EmptyState title="No books on this shelf" />}
        <View style={grid ? styles.grid : styles.list}>
          {shelf.map((book) => (
            <BookItem key={book.id} book={book} row={!grid} width={libraryGrid.tileWidth} />
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.base, paddingTop: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: libraryGrid.gap, rowGap: spacing.lg },
  list: { gap: spacing.md },
});
