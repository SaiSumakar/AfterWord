import { router } from "expo-router";
import { Keyboard as KeyboardIcon, LayoutGrid, List, Plus, ScanBarcode } from "lucide-react-native";
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Sheet, SheetRow, type SheetRef, openSheet } from "@/components/Sheet";
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  Fab,
  Header,
  IconButton,
  Screen,
  SearchBar,
  SettingsButton,
  useFabSpace,
} from "@/components/ui";
import { BOOK_STATUSES, type BookStatus } from "@/domain/entities/book";
import { showError, STATUS_LABELS } from "@/features/books/book-ui";
import { BookCover } from "@/features/books/components/BookCover";
import { useBooks } from "@/features/books/hooks/useBooks";
import { openScanner } from "@/features/books/open-scanner";
import { useSettingsStore } from "@/features/settings/stores/settings.store";
import { pressed as pressFeedback } from "@/theme/motion";
import { bookCoverWidth, libraryGrid } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";

export default function LibraryScreen() {
  const { books } = useBooks();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<BookStatus | null>(null);
  const view = useSettingsStore((state) => state.libraryView);
  const setView = useSettingsStore((state) => state.setLibraryView);
  const grid = view === "grid";
  const addSheet = useRef<SheetRef>(null);
  const fabSpace = useFabSpace();

  const needle = query.trim().toLowerCase();
  const visible = books.filter(
    (book) =>
      (!status || book.status === status) &&
      `${book.title} ${book.authors.join(" ")}`.toLowerCase().includes(needle),
  );

  return (
    <Screen>
      <Header
        title="Library"
        right={<SettingsButton />}
      />
      <View style={styles.searchRow}>
        <View style={styles.flex}>
          <SearchBar value={query} onChangeText={setQuery} placeholder="Search title or author" />
        </View>
        <IconButton
          icon={grid ? List : LayoutGrid}
          label={grid ? "Show as list" : "Show as grid"}
          onPress={() => setView(grid ? "list" : "grid").catch(showError)}
        />
      </View>
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <Chip label="All" selected={!status} onPress={() => setStatus(null)} />
          {BOOK_STATUSES.map((value) => (
            <Chip
              key={value}
              label={STATUS_LABELS[value]}
              selected={status === value}
              onPress={() => setStatus(value)}
            />
          ))}
        </ScrollView>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: fabSpace }]}
      >
        {visible.length === 0 && (
          <EmptyState
            logo={!books.length}
            title={books.length ? "No matching books" : "Your shelf is empty"}
            message={books.length ? "Try another search or filter." : undefined}
          >
            {!books.length && (
              <Button title="Add your first book" onPress={() => openSheet(addSheet)} />
            )}
          </EmptyState>
        )}
        <View style={grid ? styles.grid : styles.list}>
          {visible.map((book) => (
            <Pressable
              key={book.id}
              accessibilityRole="button"
              accessibilityLabel={book.title}
              onPress={() => router.push({ pathname: "/books/[id]", params: { id: book.id } })}
              style={({ pressed }) => [grid ? styles.tile : styles.row, pressed && (grid ? pressFeedback.shrink : styles.pressed)]}
            >
              <BookCover title={book.title} cover={book.coverImageUri} width={grid ? "100%" : bookCoverWidth.sm} />
              <View style={grid ? undefined : styles.flex}>
                <AppText variant="bodySmall" numberOfLines={grid ? 1 : 2}>
                  {book.title}
                </AppText>
                <AppText variant="caption" muted numberOfLines={1}>
                  {book.authors.join(", ")}
                </AppText>
                {!grid && (
                  <AppText variant="caption" muted>
                    {STATUS_LABELS[book.status]}
                  </AppText>
                )}
              </View>
            </Pressable>
          ))}
        </View>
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
  pressed: pressFeedback.dim,
  searchRow: { flexDirection: "row", alignItems: "center", paddingRight: spacing.sm },
  chips: { gap: spacing.sm, padding: spacing.base },
  content: { paddingHorizontal: spacing.base },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: libraryGrid.gap, rowGap: spacing.lg },
  list: { gap: spacing.md },
  tile: { width: libraryGrid.tileWidth, gap: spacing.xs },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
});
