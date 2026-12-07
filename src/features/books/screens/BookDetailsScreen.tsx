import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ArrowLeft, EllipsisVertical, Pencil, Plus, Trash2 } from "lucide-react-native";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Sheet, SheetRow, type SheetRef } from "@/components/Sheet";
import {
  AppText,
  Chip,
  EmptyState,
  Fab,
  Header,
  IconButton,
  Screen,
  SearchBar,
} from "@/components/ui";
import { BOOK_STATUSES } from "@/domain/entities/book";
import { deleteCover, showError, STATUS_LABELS } from "@/features/books/book-ui";
import { BookCover } from "@/features/books/components/BookCover";
import { PageSheet } from "@/features/books/components/PageSheet";
import { ProgressBar } from "@/features/books/components/ProgressBar";
import { useBooks } from "@/features/books/hooks/useBooks";
import { filterNotes, tagsOf } from "@/features/notes/filter-notes";
import { NoteGrid } from "@/features/notes/components/NoteGrid";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { openNote } from "@/features/notes/open-note";
import { spacing } from "@/theme/spacing";

export default function BookDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { books, fetchBookById, updateBook, deleteBook } = useBooks();
  const { notes, fetchNotesByBookId } = useNotes();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [tagId, setTagId] = useState<string | null>(null);
  const fab = useRef<ComponentRef<typeof View>>(null);
  const statusSheet = useRef<SheetRef>(null);
  const pageSheet = useRef<SheetRef>(null);
  const menuSheet = useRef<SheetRef>(null);

  useFocusEffect(
    useCallback(() => {
      Promise.all([fetchBookById(id), fetchNotesByBookId(id)]).catch(showError);
    }, [id, fetchBookById, fetchNotesByBookId]),
  );

  const book = books.find((b) => b.id === id);
  const bookNotes = notes
    .filter((note) => note.bookId === id)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const visible = filterNotes(bookNotes, query, tagId);
  const bottom = insets.bottom + spacing.lg;

  const back = <IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} />;
  if (!book) {
    return (
      <Screen>
        <Header left={back} />
      </Screen>
    );
  }

  const confirmDelete = () => {
    menuSheet.current?.dismiss();
    Alert.alert(
      "Delete this book?",
      `This deletes the book and its ${bookNotes.length} note(s). It cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteBook(id);
              deleteCover(book.coverImageUri);
              router.back();
            } catch (error) {
              showError(error);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <Header
        left={back}
        right={<IconButton icon={EllipsisVertical} label="Book options" onPress={() => menuSheet.current?.present()} />}
      />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <BookCover title={book.title} cover={book.coverImageUri} width={100} />
          <View style={styles.info}>
            <AppText variant="sectionTitle">{book.title}</AppText>
            <AppText muted>{book.authors.join(", ")}</AppText>
            <View style={styles.row}>
              <Chip selected label={`${STATUS_LABELS[book.status]} ▾`} onPress={() => statusSheet.current?.present()} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Update current page"
              onPress={() => pageSheet.current?.present()}
            >
              <ProgressBar book={book} />
            </Pressable>
          </View>
        </View>

        {bookNotes.length > 0 ? (
          <>
            <SearchBar value={query} onChangeText={setQuery} placeholder="Search in this book" />
            <View style={styles.chips}>
              {tagsOf(bookNotes).map((tag) => (
                <Chip
                  key={tag.id}
                  label={tag.name}
                  color={tag.color}
                  selected={tagId === tag.id}
                  onPress={() => setTagId(tagId === tag.id ? null : tag.id)}
                />
              ))}
            </View>
            <NoteGrid notes={visible} />
            {visible.length === 0 && <EmptyState title="No matching notes" />}
          </>
        ) : (
          <EmptyState title="No thoughts yet" message="Tap + to write your first note on this book." />
        )}
      </ScrollView>

      <View ref={fab} collapsable={false} style={[styles.fab, { bottom }]}>
        <Fab icon={Plus} label="Add note" bottom={0} onPress={() => openNote(fab, { bookId: id })} />
      </View>

      <Sheet ref={statusSheet} title="Reading status">
        {BOOK_STATUSES.map((status) => (
          <SheetRow
            key={status}
            label={STATUS_LABELS[status]}
            selected={book.status === status}
            onPress={() => {
              statusSheet.current?.dismiss();
              updateBook({ id, status }).catch(showError);
            }}
          />
        ))}
      </Sheet>
      <PageSheet ref={pageSheet} book={book} onDone={() => pageSheet.current?.dismiss()} />
      <Sheet ref={menuSheet} title={book.title}>
        <SheetRow
          icon={Pencil}
          label="Edit details"
          onPress={() => {
            menuSheet.current?.dismiss();
            router.push({ pathname: "/books/add", params: { id } });
          }}
        />
        <SheetRow icon={Trash2} label="Delete book" onPress={confirmDelete} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: 120 },
  hero: { flexDirection: "row", gap: spacing.base, paddingHorizontal: spacing.base },
  info: { flex: 1, gap: spacing.sm },
  row: { flexDirection: "row" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingHorizontal: spacing.base },
  // The wrapper gives the expand animation something to measure.
  fab: { position: "absolute", right: spacing.lg, width: 60, height: 60 },
});
