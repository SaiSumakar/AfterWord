import { router, useFocusEffect } from "expo-router";
import { Plus } from "lucide-react-native";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { Sheet, SheetRow, type SheetRef } from "@/components/Sheet";
import { Chip, EmptyState, Fab, Header, Screen, SearchBar, TAB_BAR_SPACE } from "@/components/ui";
import { showError } from "@/features/books/book-ui";
import { useBooks } from "@/features/books/hooks/useBooks";
import { NoteGrid } from "@/features/notes/components/NoteGrid";
import { filterNotes, tagsOf } from "@/features/notes/filter-notes";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { openNote } from "@/features/notes/open-note";
import { spacing } from "@/theme/spacing";

export default function NotesScreen() {
  const { notes, isLoading, fetchNotes } = useNotes();
  const { books, fetchBooks } = useBooks();
  const [query, setQuery] = useState("");
  const [tagId, setTagId] = useState<string | null>(null);
  const [bookId, setBookId] = useState<string | null>(null);
  const [oldestFirst, setOldestFirst] = useState(false);
  const fab = useRef<ComponentRef<typeof View>>(null);
  const bookSheet = useRef<SheetRef>(null);

  useFocusEffect(
    useCallback(() => {
      Promise.all([fetchBooks(), fetchNotes()]).catch(showError);
    }, [fetchBooks, fetchNotes]),
  );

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
      <Header title="Notes" />
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search your notes" />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label={oldestFirst ? "Oldest" : "Newest"} onPress={() => setOldestFirst(!oldestFirst)} />
          <Chip
            label={`${(bookId && bookTitles.get(bookId)) || "All books"} ▾`}
            selected={!!bookId}
            onPress={() => bookSheet.current?.present()}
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

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <NoteGrid notes={visible} bookTitles={bookTitles} />
        {visible.length === 0 && !isLoading && (
          <EmptyState
            title={notes.length ? "No matching notes" : "Your thoughts will live here"}
            message={notes.length ? "Try another search or filter." : "Tap + to write your first note."}
          />
        )}
      </ScrollView>

      <View ref={fab} collapsable={false} style={styles.fab}>
        <Fab
          icon={Plus}
          label="Add note"
          bottom={0}
          // A note needs a book, so an empty library goes to "Add book" first.
          onPress={() => (books.length ? openNote(fab, {}) : router.push("/books/add"))}
        />
      </View>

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
  content: { paddingBottom: TAB_BAR_SPACE + spacing["5xl"] },
  fab: { position: "absolute", right: spacing.lg, bottom: TAB_BAR_SPACE, width: 60, height: 60 },
});
