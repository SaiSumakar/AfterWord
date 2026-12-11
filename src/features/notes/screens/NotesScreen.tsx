import { router } from "expo-router";
import { ArrowDownUp, Plus } from "lucide-react-native";
import { useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { showDialog } from "@/components/Dialog";
import { PickerSheet } from "@/components/PickerSheet";
import { Sheet, SheetRow, type SheetRef, openSheet } from "@/components/Sheet";
import { Chip, EmptyState, Fab, Header, Screen, SettingsButton, useFabSpace } from "@/components/ui";
import { useBooks } from "@/features/books/hooks/useBooks";
import { NoteGrid } from "@/features/notes/components/NoteGrid";
import { tagsOf } from "@/features/notes/filter-notes";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { CAPTURE_MODES, openNote } from "@/features/notes/open-note";
import { buttonSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";

export default function NotesScreen() {
  const { notes } = useNotes();
  const { books } = useBooks();
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [bookIds, setBookIds] = useState<string[]>([]);
  const [oldestFirst, setOldestFirst] = useState(false);
  const bookSheet = useRef<SheetRef>(null);
  const tagSheet = useRef<SheetRef>(null);
  const captureSheet = useRef<SheetRef>(null);
  const fabSpace = useFabSpace();

  const tags = tagsOf(notes);
  // Every filter must match (AND). A note has one book, so the chosen books are alternatives;
  // the chosen tags must all be on the note.
  // Every item chosen is the same as no filter.
  const chosenBooks = bookIds.length === books.length ? [] : bookIds;
  const chosenTags = tagIds.length === tags.length ? [] : tagIds;
  const visible = notes
    .filter((note) => !chosenBooks.length || chosenBooks.includes(note.bookId))
    .filter((note) => chosenTags.every((id) => note.tags.some((tag) => tag.id === id)))
    .sort((a, b) => (a.createdAt.getTime() - b.createdAt.getTime()) * (oldestFirst ? 1 : -1));
  const bookTitles = new Map(books.map((b) => [b.id, b.title]));

  /** The chip text: "All", the one chosen name, or the first name plus how many more. */
  const pillLabel = (ids: string[], names: Map<string, string>, all: string) =>
    ids.length === 0 || ids.length === names.size
      ? all
      : `${names.get(ids[0]) ?? all}${ids.length > 1 ? ` + ${ids.length - 1}` : ""}`;
  const tagNames = new Map(tags.map((t) => [t.id, t.name]));

  return (
    <Screen>
      <Header title="All Notes" right={<SettingsButton />} />
      <View style={styles.chipsBox}>
        <Chip
          grow
          icon={ArrowDownUp}
          label={oldestFirst ? "Oldest first" : "Newest first"}
          accessibilityHint="Reverses the order"
          onPress={() => setOldestFirst(!oldestFirst)}
        />
        <Chip
          grow
          dropdown
          label={pillLabel(bookIds, bookTitles, "All books")}
          selected={!!chosenBooks.length}
          onPress={() => openSheet(bookSheet)}
        />
        <Chip
          grow
          dropdown
          label={pillLabel(tagIds, tagNames, "All tags")}
          selected={!!chosenTags.length}
          onPress={() => openSheet(tagSheet)}
        />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: fabSpace }}>
        <NoteGrid notes={visible} bookTitles={bookTitles} />
        {visible.length === 0 && (
          <EmptyState
            logo={!notes.length}
            title={notes.length ? "No matching notes" : "Your thoughts will live here"}
            message={notes.length ? "Try another filter." : "Tap + to write your first note."}
          />
        )}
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
      <PickerSheet
        ref={bookSheet}
        title="Filter by book"
        allLabel="All books"
        items={books.map((b) => ({ id: b.id, label: b.title }))}
        selectedIds={bookIds}
        onChange={setBookIds}
      />
      <PickerSheet
        ref={tagSheet}
        title="Filter by tag"
        allLabel="All tags"
        items={tags.map((t) => ({ id: t.id, label: t.name }))}
        selectedIds={tagIds}
        onChange={setTagIds}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipsBox: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    minHeight: buttonSize.md,
    alignItems: "center",
    marginTop: spacing.xxs,
    marginBottom: spacing.sm,
  },
});
