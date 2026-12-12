import { router } from "expo-router";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Plus, SlidersHorizontal } from "lucide-react-native";
import { useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { showDialog } from "@/components/Dialog";
import { Sheet, SheetRow, type SheetRef, openSheet } from "@/components/Sheet";
import { Button, EmptyState, Fab, Header, IconButton, Screen, SettingsButton, useFabSpace } from "@/components/ui";
import type { NoteWithDetails } from "@/domain/entities/note";
import { NO_FILTERS, filterCount, type SearchFilters } from "@/domain/search-filters";
import { useBooks } from "@/features/books/hooks/useBooks";
import { NoteGrid } from "@/features/notes/components/NoteGrid";
import { tagsOf } from "@/features/notes/filter-notes";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { CAPTURE_MODES, openNote } from "@/features/notes/open-note";
import { FilterChips, FilterSheet } from "@/features/search/components/FilterSheet";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

/** Every filter that is on must match. */
const matches = (note: NoteWithDetails, f: SearchFilters) =>
  (!f.bookId || note.bookId === f.bookId) &&
  f.tagIds.every((id) => note.tags.some((tag) => tag.id === id)) &&
  (!f.hasImage || note.images.length > 0) &&
  (!f.hasQuote || !!note.referenceText) &&
  (f.show === "all" || (f.show === "summaries") === (note.kind === "summary"));

export default function NotesScreen() {
  const { notes } = useNotes();
  const { books } = useBooks();
  const colors = useColors();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [oldestFirst, setOldestFirst] = useState(false);
  const filterSheet = useRef<SheetRef>(null);
  const captureSheet = useRef<SheetRef>(null);
  const fabSpace = useFabSpace();

  const tags = tagsOf(notes);
  const count = filterCount(filters);
  const visible = notes
    .filter((note) => matches(note, filters))
    .sort((a, b) => (a.createdAt.getTime() - b.createdAt.getTime()) * (oldestFirst ? 1 : -1));
  // With one book chosen, its title on every card says nothing.
  const bookTitles = filters.bookId ? undefined : new Map(books.map((b) => [b.id, b.title]));

  return (
    <Screen>
      <Header
        title="Notes"
        right={
          <View style={styles.actions}>
            <IconButton
              icon={oldestFirst ? ArrowUpNarrowWide : ArrowDownWideNarrow}
              label={oldestFirst ? "Oldest first. Show newest first" : "Newest first. Show oldest first"}
              color={oldestFirst ? colors.primaryText : undefined}
              onPress={() => setOldestFirst(!oldestFirst)}
            />
            <IconButton
              icon={SlidersHorizontal}
              label={count ? `Filters, ${count} on` : "Filters"}
              color={count ? colors.primaryText : undefined}
              onPress={() => openSheet(filterSheet)}
            />
            <SettingsButton />
          </View>
        }
      />
      <FilterChips filters={filters} onChange={setFilters} books={books} tags={tags} />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: fabSpace }]}>
        <NoteGrid notes={visible} bookTitles={bookTitles} />
        {visible.length === 0 &&
          (notes.length ? (
            <EmptyState title="No notes match these filters">
              <Button secondary title="Clear filters" onPress={() => setFilters(NO_FILTERS)} />
            </EmptyState>
          ) : (
            <EmptyState logo title="Your thoughts will live here" message="Tap + to write your first note." />
          ))}
      </ScrollView>

      <Fab
        icon={Plus}
        label="Add note"
        onPress={() =>
          books.length
            ? openSheet(captureSheet)
            : showDialog("Add a book first", "Every note belongs to a book.", [
                { text: "Not now", style: "cancel" },
                { text: "Add a book", onPress: () => router.push("/books/add") },
              ])
        }
      />

      <Sheet ref={captureSheet} title="New note">
        {CAPTURE_MODES.map((m) => (
          <SheetRow
            key={m.mode}
            icon={m.icon}
            label={m.label}
            onPress={() => captureSheet.current?.dismiss(() => openNote({ capture: m.mode }))}
          />
        ))}
      </Sheet>
      <FilterSheet ref={filterSheet} notesOnly filters={filters} onChange={setFilters} typing={false} books={books} tags={tags} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", alignItems: "center" },
  content: { paddingTop: spacing.md },
});
