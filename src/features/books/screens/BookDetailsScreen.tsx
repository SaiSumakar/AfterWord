import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, EllipsisVertical, Pencil, Plus, Trash2 } from "lucide-react-native";
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { showDialog } from "@/components/Dialog";
import { Sheet, SheetRow, type SheetRef, openSheet } from "@/components/Sheet";
import {
  AppText,
  Card,
  Chip,
  EmptyState,
  Fab,
  Header,
  IconButton,
  Screen,
  SearchBar,
} from "@/components/ui";
import { BOOK_STATUSES } from "@/domain/entities/book";
import { showError, STATUS_LABELS } from "@/features/books/book-ui";
import { BookCover } from "@/features/books/components/BookCover";
import { PageSheet } from "@/features/books/components/PageSheet";
import { showSummaryPrompt } from "@/features/books/components/SummarySheet";
import { finishBook } from "@/features/books/finish-book";
import { ProgressBar } from "@/features/books/components/ProgressBar";
import { useBooks } from "@/features/books/hooks/useBooks";
import { haptics } from "@/features/settings/haptics";
import { filterNotes, tagsOf } from "@/features/notes/filter-notes";
import { NoteCard } from "@/features/notes/components/NoteCard";
import { NoteGrid } from "@/features/notes/components/NoteGrid";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { openNote } from "@/features/notes/open-note";
import { plural } from "@/shared/utils/plural";
import { pressed as pressFeedback } from "@/theme/motion";
import { bookCoverWidth, buttonSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";

export default function BookDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { books, updateBook, deleteBook } = useBooks();
  const { notes } = useNotes();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [tagId, setTagId] = useState<string | null>(null);
  const statusSheet = useRef<SheetRef>(null);
  const pageSheet = useRef<SheetRef>(null);
  const menuSheet = useRef<SheetRef>(null);
  // Set while deleting, so the screen stays blank as it closes instead of saying "not found".
  const [deleting, setDeleting] = useState(false);

  const book = books.find((b) => b.id === id);
  const bookNotes = notes
    .filter((note) => note.bookId === id)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  // The summary is pinned above the notes, not listed among them.
  const summary = bookNotes.find((note) => note.kind === "summary");
  const notesOnly = bookNotes.filter((note) => note.kind !== "summary");
  const visible = filterNotes(notesOnly, query, tagId);
  const bottom = insets.bottom + spacing.lg;

  const back = <IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} />;
  if (!book) {
    return (
      <Screen>
        <Header left={back} />
        {!deleting && <EmptyState title="Book not found" message="It may have been deleted." />}
      </Screen>
    );
  }

  const confirmDelete = () => {
    showDialog(
      "Delete this book?",
      bookNotes.length
        ? `This deletes the book and its ${plural(bookNotes.length, "note")}. It cannot be undone.`
        : "This deletes the book. It cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setDeleting(true);
              await deleteBook(id);
              haptics.deleted();
              router.back();
            } catch (error) {
              setDeleting(false);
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
        right={<IconButton icon={EllipsisVertical} label="Book options" onPress={() => openSheet(menuSheet)} />}
      />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[styles.content, { paddingBottom: bottom + buttonSize.fab + spacing.base }]}>
        <View style={styles.hero}>
          <BookCover title={book.title} cover={book.coverImageUri} width={bookCoverWidth.xl} />
          <View style={styles.info}>
            <AppText variant="sectionTitle">{book.title}</AppText>
            <AppText muted>{book.authors.join(", ")}</AppText>
            <View style={styles.row}>
              <Chip selected dropdown label={STATUS_LABELS[book.status]} onPress={() => openSheet(statusSheet)} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Update current page"
              onPress={() => openSheet(pageSheet)}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <ProgressBar book={book} notePages={bookNotes.map((note) => note.pageNumber)} />
            </Pressable>
          </View>
        </View>

        {summary ? (
          <View style={styles.section}>
            <AppText variant="cardTitle">Your summary</AppText>
            <NoteCard note={summary} />
          </View>
        ) : (
          book.status === "FINISHED" && (
            <Card
              accessibilityHint="Opens a box to write your summary"
              onPress={() => showSummaryPrompt(book, `Your thoughts on “${book.title}”`)}
              style={styles.section}
            >
              <AppText variant="cardTitle">Add your summary</AppText>
              <AppText muted>What will you take away from this book?</AppText>
            </Card>
          )
        )}

        {notesOnly.length > 0 ? (
          <>
            <SearchBar value={query} onChangeText={setQuery} placeholder="Search in this book" />
            <View style={styles.chips}>
              {tagsOf(notesOnly).map((tag) => (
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
          <EmptyState logo title="No thoughts yet" message="Tap + to write your first note on this book." />
        )}
      </ScrollView>

      <Fab icon={Plus} label="Add note" bottom={bottom} onPress={() => openNote({ bookId: id })} />

      <Sheet ref={statusSheet} title="Reading status">
        {BOOK_STATUSES.map((status) => (
          <SheetRow
            key={status}
            label={STATUS_LABELS[status]}
            selected={book.status === status}
            onPress={() => {
              if (status === "FINISHED" && book.status !== "FINISHED") {
                // The summary sheet opens once this one has gone.
                statusSheet.current?.dismiss(() => finishBook(book).catch(showError));
                return;
              }
              statusSheet.current?.dismiss();
              if (status === book.status) return;
              updateBook({ id, status })
                .then(status === "FINISHED" ? haptics.bookFinished : haptics.progressChanged)
                .catch(showError);
            }}
          />
        ))}
      </Sheet>
      <PageSheet ref={pageSheet} book={book} onDone={(then) => pageSheet.current?.dismiss(then)} />
      <Sheet ref={menuSheet} title={book.title}>
        <SheetRow
          icon={Pencil}
          label="Edit details"
          onPress={() => {
            menuSheet.current?.dismiss(() =>
              router.push({ pathname: "/books/add", params: { id } }),
            );
          }}
        />
        <SheetRow
          icon={Trash2}
          destructive
          label="Delete book"
          onPress={() => menuSheet.current?.dismiss(confirmDelete)}
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  pressed: pressFeedback.dim,
  hero: { flexDirection: "row", gap: spacing.base, paddingHorizontal: spacing.base },
  info: { flex: 1, gap: spacing.sm },
  row: { flexDirection: "row" },
  section: { gap: spacing.sm, marginHorizontal: spacing.base },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingHorizontal: spacing.base },
});
