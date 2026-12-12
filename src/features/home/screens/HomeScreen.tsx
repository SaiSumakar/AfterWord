import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";

import { type SheetRef, openSheet } from "@/components/Sheet";
import { AppText, Button, Card, EmptyState, Header, Screen, SettingsButton, useTabBarSpace } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import type { NoteWithDetails } from "@/domain/entities/note";
import { showError } from "@/features/books/book-ui";
import { BookCover } from "@/features/books/components/BookCover";
import { PageSheet } from "@/features/books/components/PageSheet";
import { ProgressBar } from "@/features/books/components/ProgressBar";
import { useBooks } from "@/features/books/hooks/useBooks";
import { openScanner } from "@/features/books/open-scanner";
import { ago, pickDailyNotes } from "@/features/home/daily-notes";
import { BookItem } from "@/features/library/components/BookItem";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { CAPTURE_MODES, openNote } from "@/features/notes/open-note";
import { useNoteFontSize } from "@/features/settings/stores/settings.store";
import { htmlToPlain, pageLabel, splitQuotes } from "@/shared/utils/note-text";
import { plural } from "@/shared/utils/plural";
import { pressed as pressFeedback } from "@/theme/motion";
import { bookCoverWidth, buttonSize, iconSize, inputSize, noteCardPeek } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { fontFamily, noteText, quoteText } from "@/theme/typography";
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
  const colors = useColors();

  // Android may close the app while the camera is open; the app restarts here, so recover the photo.
  useEffect(() => {
    ImagePicker.getPendingResultAsync()
      .then((result) => {
        if (result && !("code" in result) && !result.canceled) openNote({ photo: result.assets[0].uri });
      })
      .catch(showError);
  }, []);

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
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}>
        {books.length === 0 && (
          <EmptyState logo title="Add your first book" message="Then keep every thought you have while reading it.">
            <Button title="Scan barcode" onPress={openScanner} />
            <Button secondary title="Enter manually" onPress={() => router.push("/books/add")} />
          </EmptyState>
        )}

        {hero && (
          <Hero
            book={hero}
            lastNote={lastNote.get(hero.id)}
            notePages={notes.filter((note) => note.bookId === hero.id).map((note) => note.pageNumber)}
          />
        )}

        {daily.length > 0 && (
          <Section title="From your notes">
            <NoteCards picks={daily} books={books} />
          </Section>
        )}

        {others.length > 0 && (
          <Section title="Also reading">
            <View style={styles.rows}>
              {others.map((book) => (
                <ReadingRow key={book.id} book={book} />
              ))}
            </View>
          </Section>
        )}

        {!hero && waiting.length > 0 && (
          <Section title="Up next">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
              {waiting.map((book) => (
                <BookItem key={book.id} book={book} width={bookCoverWidth.lg} />
              ))}
            </ScrollView>
          </Section>
        )}
        {!hero && !waiting.length && books.length > 0 && (
          <EmptyState title={`You've finished ${plural(finished, "book")}`} message="Ready for the next one?">
            <Button title="Add a book" onPress={() => router.push("/books/add")} />
          </EmptyState>
        )}

        {books.length > 0 && (
          <AppText variant="caption" style={[styles.summary, { color: colors.textTertiary }]}>
            {[plural(books.length, "book"), `${finished} finished`, plural(notes.length, "note")].join(" · ")}
          </AppText>
        )}
      </ScrollView>
    </Screen>
  );
}

/** A quiet heading like the Library shelves, so the page reads as one system. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="label" muted style={styles.inset}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

/** Another book in progress: small cover, title, and where you are in it. */
function ReadingRow({ book }: { book: Book }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={book.title}
      onPress={() => openBook(book.id)}
      style={({ pressed }) => [styles.readingRow, pressed && styles.pressed]}
    >
      <BookCover title={book.title} cover={book.coverImageUri} width={bookCoverWidth.xs} />
      <View style={styles.readingText}>
        <AppText variant="bodySmall" numberOfLines={1} style={styles.readingTitle}>
          {book.title}
        </AppText>
        <ProgressBar book={book} />
      </View>
    </Pressable>
  );
}

/** The book you're reading: the cover and title open it, the progress row updates the page, the bar below captures a thought. */
function Hero({ book, lastNote, notePages }: { book: Book; lastNote?: Date; notePages: (number | null)[] }) {
  const colors = useColors();
  const pageSheet = useRef<SheetRef>(null);
  return (
    <Card style={styles.hero}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${book.title}, ${book.authors.join(", ")}`}
        accessibilityHint="Opens the book"
        onPress={() => openBook(book.id)}
        style={({ pressed }) => [styles.heroRow, pressed && styles.pressed]}
      >
        <BookCover title={book.title} cover={book.coverImageUri} width={bookCoverWidth.xl} />
        <View style={styles.heroText}>
          <AppText variant="sectionTitle" numberOfLines={3}>
            {book.title}
          </AppText>
          <AppText variant="bodySmall" muted numberOfLines={1}>
            {book.authors.join(", ")}
          </AppText>
          <View style={styles.flex} />
          {lastNote && (
            <AppText variant="caption" muted>
              Last note {ago(lastNote)}
            </AppText>
          )}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Update current page"
        // Taller to the finger than it looks: 44 pt with the slop.
        hitSlop={spacing.sm}
        onPress={() => openSheet(pageSheet)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <ProgressBar
          book={book}
          notePages={notePages}
          right={
            <AppText variant="label" style={{ color: colors.primaryText }}>
              Update page
            </AppText>
          }
        />
      </Pressable>
      <Composer bookId={book.id} />
      <PageSheet ref={pageSheet} book={book} onDone={(then) => pageSheet.current?.dismiss(then)} />
    </Card>
  );
}

/** One Keep-style bar: tap the text to write, or an icon on the right to capture another way. */
function Composer({ bookId }: { bookId: string }) {
  const colors = useColors();
  const [text, ...others] = CAPTURE_MODES;
  return (
    <View style={[styles.composer, { backgroundColor: colors.surfaceSecondary }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add a thought"
        onPress={() => openNote({ bookId })}
        style={({ pressed }) => [styles.composerText, pressed && styles.pressed]}
      >
        <text.icon size={iconSize.md} color={colors.primary} />
        <AppText muted>Add a thought…</AppText>
      </Pressable>
      {others.map((m) => (
        <Pressable
          key={m.mode}
          accessibilityRole="button"
          accessibilityLabel={m.label}
          onPress={() => openNote({ bookId, capture: m.mode })}
          style={({ pressed }) => [styles.composerIcon, pressed && styles.pressed]}
        >
          <m.icon size={iconSize.md} color={colors.textSecondary} />
        </Pressable>
      ))}
    </View>
  );
}

/** Today's notes: a quote in the serif with a hanging mark, as on the Notes grid, one size up. */
function NoteCards({ picks, books }: { picks: ReturnType<typeof dailyNotes>; books: Book[] }) {
  const colors = useColors();
  const size = useNoteFontSize();
  const window = useWindowDimensions();
  // The next card peeks in, so it is clear there is more to swipe to.
  const width = picks.length > 1 ? window.width * noteCardPeek : window.width - spacing.base * 2;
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
          <Card
            key={note.id}
            accessibilityHint="Opens the note"
            onPress={() => openNote({ id: note.id })}
            style={[styles.card, { width }]}
          >
            {quote ? (
              <AppText numberOfLines={6} style={quoteText(size)}>
                <AppText style={[quoteText(size), { color: colors.primary }]}>“</AppText>
                {text}
              </AppText>
            ) : (
              <AppText numberOfLines={6} style={noteText(size)}>
                {text}
              </AppText>
            )}
            <View style={styles.cardFooter}>
              {book && <BookCover title="" cover={book.coverImageUri} width={bookCoverWidth["2xs"]} />}
              <AppText variant="caption" muted numberOfLines={1} style={styles.flex}>
                {book?.title}
              </AppText>
              <AppText variant="caption" muted style={styles.tabular}>
                {[note.pageNumber && pageLabel(note.pageNumber), ago(note.createdAt)].filter(Boolean).join(" · ")}
              </AppText>
            </View>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: pressFeedback.dim,
  tabular: { fontVariant: ["tabular-nums"] },
  content: { gap: spacing["2xl"], paddingTop: spacing.sm },
  inset: { marginHorizontal: spacing.base },
  section: { gap: spacing.md },
  shelf: { gap: spacing.md, paddingHorizontal: spacing.base, alignItems: "stretch" },
  hero: { marginHorizontal: spacing.base, gap: spacing.lg },
  heroRow: { flexDirection: "row", gap: spacing.lg },
  heroText: { flex: 1, gap: spacing.xs, paddingVertical: spacing.xxs },
  composer: { flexDirection: "row", alignItems: "center", height: inputSize.lg, borderRadius: inputSize.lg / 2, paddingRight: spacing.xs },
  composerText: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md, alignSelf: "stretch", paddingLeft: spacing.lg },
  composerIcon: { width: buttonSize.md, height: buttonSize.md, alignItems: "center", justifyContent: "center" },
  rows: { gap: spacing.base, marginHorizontal: spacing.base },
  readingRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: buttonSize.md },
  readingText: { flex: 1, gap: spacing.xs },
  readingTitle: { fontFamily: fontFamily.app.semibold },
  card: { justifyContent: "space-between", gap: spacing.lg },
  cardFooter: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  summary: { textAlign: "center", marginTop: spacing.sm },
});
