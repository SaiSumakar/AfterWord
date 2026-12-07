import { router, useFocusEffect } from "expo-router";
import { Plus, Settings } from "lucide-react-native";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { type SheetRef } from "@/components/Sheet";
import { AppText, Button, EmptyState, Header, IconButton, Screen, TAB_BAR_SPACE } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import { showError } from "@/features/books/book-ui";
import { BookCover } from "@/features/books/components/BookCover";
import { PageSheet } from "@/features/books/components/PageSheet";
import { ProgressBar } from "@/features/books/components/ProgressBar";
import { useBooks } from "@/features/books/hooks/useBooks";
import { NoteGrid } from "@/features/notes/components/NoteGrid";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { openNote } from "@/features/notes/open-note";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

const openBook = (id: string) => router.push({ pathname: "/books/[id]", params: { id } });

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default function HomeScreen() {
  const { books, fetchBooks } = useBooks();
  const { notes, fetchNotes } = useNotes();
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      Promise.all([fetchBooks(), fetchNotes()])
        .catch(showError)
        .finally(() => setLoaded(true));
    }, [fetchBooks, fetchNotes]),
  );

  const recentNotes = [...notes].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  // "Most recently active": the later of the book's last edit and its newest note.
  const activity = (book: Book) =>
    Math.max(
      book.updatedAt.getTime(),
      recentNotes.find((n) => n.bookId === book.id)?.createdAt.getTime() ?? 0,
    );
  const [hero, ...others] = books
    .filter((b) => b.status === "CURRENTLY_READING")
    .sort((a, b) => activity(b) - activity(a));
  const waiting = books.filter((b) => b.status === "WANT_TO_READ");

  return (
    <Screen>
      <Header
        title={greeting()}
        right={<IconButton icon={Settings} label="Settings" onPress={() => router.push("/settings")} />}
      />
      {loaded && (
        <ScrollView contentContainerStyle={styles.content}>
          {books.length === 0 && (
            <EmptyState title="Add your first book" message="Then keep every thought you have while reading it.">
              <Button title="Scan barcode" onPress={() => router.push("/books/scan")} />
              <Button secondary title="Enter manually" onPress={() => router.push("/books/add")} />
            </EmptyState>
          )}

          {hero && <Hero book={hero} />}

          {others.length > 0 && (
            <Section title="Also reading">
              {others.map((book) => (
                <OtherBook key={book.id} book={book} />
              ))}
            </Section>
          )}

          {!hero && waiting.length > 0 && (
            <EmptyState
              title="Your next read?"
              message={`You have ${waiting.length} book(s) waiting on your shelf. Tap one when you are ready.`}
            />
          )}
          {!hero && !waiting.length && books.length > 0 && (
            <EmptyState title={`You've finished ${books.length} book(s)`} message="Ready for the next one?">
              <Button title="Add a book" onPress={() => router.push("/books/add")} />
            </EmptyState>
          )}
          {!hero && waiting.length > 0 && <Shelf books={waiting} />}

          {recentNotes.length > 0 && (
            <Section title="Recent notes" flush>
              <NoteGrid
                notes={recentNotes.slice(0, 4)}
                bookTitles={new Map(books.map((b) => [b.id, b.title]))}
              />
            </Section>
          )}

          {books.length > 0 && (
            <Section title="Recently added" flush>
              <Shelf books={books.slice(0, 10)} />
            </Section>
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

function Section({ title, flush, children }: { title: string; flush?: boolean; children: React.ReactNode }) {
  return (
    <View style={[styles.section, !flush && styles.inset]}>
      <AppText variant="cardTitle" style={flush && styles.inset}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

function Shelf({ books }: { books: Book[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
      {books.map((book) => (
        <Pressable
          key={book.id}
          accessibilityRole="button"
          accessibilityLabel={book.title}
          onPress={() => openBook(book.id)}
        >
          <BookCover title={book.title} cover={book.coverImageUri} width={80} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Hero({ book }: { book: Book }) {
  const colors = useColors();
  const addRef = useRef<ComponentRef<typeof View>>(null);
  const pageSheet = useRef<SheetRef>(null);
  return (
    <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable accessibilityRole="button" onPress={() => openBook(book.id)} style={styles.heroRow}>
        <BookCover title={book.title} cover={book.coverImageUri} width={90} />
        <View style={styles.flex}>
          <AppText variant="sectionTitle" numberOfLines={3}>
            {book.title}
          </AppText>
          <AppText muted numberOfLines={1}>
            {book.authors.join(", ")}
          </AppText>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Update current page"
        onPress={() => pageSheet.current?.present()}
      >
        <ProgressBar book={book} />
      </Pressable>
      <View ref={addRef} collapsable={false}>
        <Button icon={Plus} title="Add a thought" onPress={() => openNote(addRef, { bookId: book.id })} />
      </View>
      <PageSheet ref={pageSheet} book={book} onDone={() => pageSheet.current?.dismiss()} />
    </View>
  );
}

function OtherBook({ book }: { book: Book }) {
  const addRef = useRef<ComponentRef<typeof View>>(null);
  return (
    <View style={styles.otherRow}>
      <Pressable accessibilityRole="button" onPress={() => openBook(book.id)} style={[styles.otherRow, styles.flex]}>
        <BookCover title={book.title} cover={book.coverImageUri} width={48} />
        <View style={styles.flex}>
          <AppText numberOfLines={1}>{book.title}</AppText>
          <ProgressBar book={book} />
        </View>
      </Pressable>
      <View ref={addRef} collapsable={false}>
        <IconButton icon={Plus} label={`Add note to ${book.title}`} onPress={() => openNote(addRef, { bookId: book.id })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.xl, paddingBottom: TAB_BAR_SPACE },
  inset: { marginHorizontal: spacing.base },
  section: { gap: spacing.md },
  shelf: { gap: spacing.md, paddingHorizontal: spacing.base },
  hero: {
    marginHorizontal: spacing.base,
    padding: spacing.base,
    gap: spacing.md,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  heroRow: { flexDirection: "row", gap: spacing.base },
  otherRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
});
