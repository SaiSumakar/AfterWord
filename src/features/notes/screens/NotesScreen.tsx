import { router } from "expo-router";
import { ArrowDownUp, Plus } from "lucide-react-native";
import { useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { showDialog } from "@/components/Dialog";
import { Sheet, SheetRow, type SheetRef, openSheet } from "@/components/Sheet";
import { Chip, EmptyState, Fab, Header, Screen, SearchBar, SettingsButton, useFabSpace } from "@/components/ui";
import { useBooks } from "@/features/books/hooks/useBooks";
import { NoteGrid } from "@/features/notes/components/NoteGrid";
import { filterNotes, tagsOf } from "@/features/notes/filter-notes";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { openNote } from "@/features/notes/open-note";
import { spacing } from "@/theme/spacing";

export default function NotesScreen() {
  const { notes } = useNotes();
  const { books } = useBooks();
  const [query, setQuery] = useState("");
  const [tagId, setTagId] = useState<string | null>(null);
  const [bookId, setBookId] = useState<string | null>(null);
  const [oldestFirst, setOldestFirst] = useState(false);
  const bookSheet = useRef<SheetRef>(null);
  const fabSpace = useFabSpace();

  const visible = filterNotes(notes, query, tagId)
    .filter((note) => !bookId || note.bookId === bookId)
    .sort((a, b) => (a.createdAt.getTime() - b.createdAt.getTime()) * (oldestFirst ? 1 : -1));
  const bookTitles = new Map(books.map((b) => [b.id, b.title]));

  const selectBook = (id: string | null) => {
    setBookId(id);
    bookSheet.current?.dismiss();
  };

  return (
    <Screen>
      <Header title="Notes" right={<SettingsButton />} />
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search your notes" />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip
            icon={ArrowDownUp}
            label={oldestFirst ? "Oldest first" : "Newest first"}
            accessibilityHint="Reverses the order"
            onPress={() => setOldestFirst(!oldestFirst)}
          />
          <Chip
            dropdown
            label={(bookId && bookTitles.get(bookId)) || "All books"}
            selected={!!bookId}
            onPress={() => openSheet(bookSheet)}
          />
          {tagsOf(notes).map((tag) => (
            <Chip
              key={tag.id}
              label={tag.name}
              color={tag.color}
              selected={tagId === tag.id}
              onPress={() => setTagId(tagId === tag.id ? null : tag.id)}
            />
          ))}
        </ScrollView>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: fabSpace }}>
        <NoteGrid notes={visible} bookTitles={bookTitles} />
        {visible.length === 0 && (
          <EmptyState
            logo={!notes.length}
            title={notes.length ? "No matching notes" : "Your thoughts will live here"}
            message={notes.length ? "Try another search or filter." : "Tap + to write your first note."}
          />
        )}
      </ScrollView>

      <Fab
        icon={Plus}
        label="Add note"
        onPress={() =>
          books.length
            ? openNote({})
            : showDialog("Add a book first", "Every note belongs to a book.", [
                { text: "Not now", style: "cancel" },
                { text: "Add a book", onPress: () => router.push("/books/add") },
              ])
        }
      />

      <Sheet ref={bookSheet} title="Filter by book">
        <SheetRow label="All books" selected={!bookId} onPress={() => selectBook(null)} />
        {books.map((b) => (
          <SheetRow key={b.id} label={b.title} selected={b.id === bookId} onPress={() => selectBook(b.id)} />
        ))}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { gap: spacing.sm, padding: spacing.base },
});
