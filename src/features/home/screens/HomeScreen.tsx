import { router } from "expo-router";
import { Plus } from "lucide-react-native";
import { useRef } from "react";
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";

import { type SheetRef, openSheet } from "@/components/Sheet";
import { AppText, Button, EmptyState, Header, Screen, SettingsButton, useTabBarSpace } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import type { NoteWithDetails } from "@/domain/entities/note";
import { BookCover } from "@/features/books/components/BookCover";
import { PageSheet } from "@/features/books/components/PageSheet";
import { ProgressBar } from "@/features/books/components/ProgressBar";
import { useBooks } from "@/features/books/hooks/useBooks";
import { openScanner } from "@/features/books/open-scanner";
import { ago, pickDailyNotes } from "@/features/home/daily-notes";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { openNote } from "@/features/notes/open-note";
import { useNoteFontSize } from "@/features/settings/stores/settings.store";
import { htmlToPlain, splitQuotes } from "@/shared/utils/note-text";
import { plural } from "@/shared/utils/plural";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { fontFamily } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

const openBook = (id: string) => router.push({ pathname: "/books/[id]", params: { id } });

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

/** Today's picks, with the text each card shows: the first quote, else the note's own words. */
function dailyNotes(notes: NoteWithDetails[]) {
  const withText = notes
    .map((note) => {
      const quote = splitQuotes(note.referenceText)[0];
      return { note, bookId: note.bookId, createdAt: note.createdAt, quote: !!quote, text: quote ?? htmlToPlain(note.content).trim() };
    })
    .filter(({ text }) => text);
  return pickDailyNotes(withText);
}

export default function HomeScreen() {
  const { books } = useBooks();
  const { notes } = useNotes();

  // The newest note's date for each book.
  const lastNote = new Map<string, Date>();
  for (const note of notes) {
    const seen = lastNote.get(note.bookId);
    if (!seen || note.createdAt > seen) lastNote.set(note.bookId, note.createdAt);
  }
  // "Most recently active": the later of the book's last edit and its newest note.
  const activity = (book: Book) => Math.max(book.updatedAt.getTime(), lastNote.get(book.id)?.getTime() ?? 0);
  const [hero, ...others] = books
    .filter((b) => b.status === "CURRENTLY_READING")
    .sort((a, b) => activity(b) - activity(a));
  const waiting = books.filter((b) => b.status === "WANT_TO_READ");
  const finished = books.filter((b) => b.status === "FINISHED").length;
  const daily = dailyNotes(notes);
  const tabBarSpace = useTabBarSpace();

  return (
    <Screen>
      <Header title={greeting()} right={<SettingsButton />} />
      <AppText muted style={styles.date}>
        {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
      </AppText>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}>
        {books.length === 0 && (
          <EmptyState logo title="Add your first book" message="Then keep every thought you have while reading it.">
            <Button title="Scan barcode" onPress={openScanner} />
            <Button secondary title="Enter manually" onPress={() => router.push("/books/add")} />
          </EmptyState>
        )}

        {hero && <Hero book={hero} lastNote={lastNote.get(hero.id)} />}

        {others.length > 0 && (
          <Section title="Also reading">
            <Shelf books={others} progress />
          </Section>
        )}

        {daily.length > 0 && (
          <Section title="From your notes">
            <NoteCards picks={daily} books={books} />
          </Section>
        )}

        {!hero && waiting.length > 0 && (
          <Section title="Up next">
            <Shelf books={waiting} />
          </Section>
        )}
        {!hero && !waiting.length && books.length > 0 && (
          <EmptyState title={`You've finished ${plural(finished, "book")}`} message="Ready for the next one?">
            <Button title="Add a book" onPress={() => router.push("/books/add")} />
          </EmptyState>
        )}

        {books.length > 0 && (
          <AppText variant="caption" muted style={styles.summary}>
            {[plural(books.length, "book"), `${finished} finished`, plural(notes.length, "note")].join(" · ")}
          </AppText>
        )}
      </ScrollView>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="cardTitle" style={styles.inset}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

function Shelf({ books, progress }: { books: Book[]; progress?: boolean }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
      {books.map((book) => (
        <Pressable
          key={book.id}
          accessibilityRole="button"
          accessibilityLabel={book.title}
          onPress={() => openBook(book.id)}
          style={({ pressed }) => [styles.shelfItem, pressed && styles.pressed]}
        >
          <BookCover title={book.title} cover={book.coverImageUri} width="100%" />
          {progress ? (
            <ProgressBar book={book} compact />
          ) : (
            <AppText variant="caption" muted numberOfLines={1}>
              {book.title}
            </AppText>
          )}
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Hero({ book, lastNote }: { book: Book; lastNote?: Date }) {
  const colors = useColors();
  const pageSheet = useRef<SheetRef>(null);
  return (
    <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable accessibilityRole="button" onPress={() => openBook(book.id)} style={({ pressed }) => [styles.heroRow, pressed && styles.pressed]}>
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
        onPress={() => openSheet(pageSheet)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <ProgressBar book={book} right={lastNote && `last note ${ago(lastNote)}`} />
      </Pressable>
      <Button icon={Plus} title="Add a thought" onPress={() => openNote({ bookId: book.id })} />
      <PageSheet ref={pageSheet} book={book} onDone={(then) => pageSheet.current?.dismiss(then)} />
    </View>
  );
}

function NoteCards({ picks, books }: { picks: ReturnType<typeof dailyNotes>; books: Book[] }) {
  const colors = useColors();
  const size = useNoteFontSize();
  const window = useWindowDimensions();
  // The next card peeks in, so it is clear there is more to swipe to.
  const width = picks.length > 1 ? window.width * 0.85 : window.width - spacing.base * 2;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={width + spacing.md}
      decelerationRate="fast"
      contentContainerStyle={styles.shelf}
    >
      {picks.map(({ note, quote, text }) => {
        const book = books.find((b) => b.id === note.bookId);
        return (
          <Pressable
            key={note.id}
            accessibilityRole="button"
            accessibilityHint="Opens the note"
            onPress={() => openNote({ id: note.id })}
            style={({ pressed }) => [
              styles.card,
              { width, backgroundColor: colors.surface, borderColor: colors.border },
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.cardText}>
              {quote && (
                <AppText style={[styles.mark, { color: colors.primary }]} accessible={false}>
                  {"“"}
                </AppText>
              )}
              <AppText
                numberOfLines={5}
                style={[{ fontSize: size, lineHeight: size * 1.6 }, quote && { fontFamily: fontFamily.reading.regular }]}
              >
                {text}
              </AppText>
            </View>
            <View style={styles.cardFooter}>
              {book && <BookCover title="" cover={book.coverImageUri} width={22} />}
              <AppText variant="caption" muted numberOfLines={1} style={styles.flex}>
                {[book?.title, note.pageNumber && `p. ${note.pageNumber}`].filter(Boolean).join(" · ")}
              </AppText>
              <AppText variant="caption" muted>
                {ago(note.createdAt)}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  date: { paddingHorizontal: spacing.base, marginTop: -spacing.sm, marginBottom: spacing.base },
  content: { gap: spacing.xl },
  inset: { marginHorizontal: spacing.base },
  section: { gap: spacing.md },
  shelf: { gap: spacing.md, paddingHorizontal: spacing.base },
  shelfItem: { width: 72, gap: spacing.xs },
  hero: {
    marginHorizontal: spacing.base,
    padding: spacing.base,
    gap: spacing.md,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  heroRow: { flexDirection: "row", gap: spacing.base },
  card: {
    padding: spacing.base,
    gap: spacing.md,
    justifyContent: "space-between",
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardText: { gap: spacing.xs },
  mark: { fontFamily: fontFamily.reading.regular, fontSize: 40, lineHeight: 40, marginBottom: -spacing.md },
  cardFooter: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  summary: { textAlign: "center", marginTop: spacing.base },
});
