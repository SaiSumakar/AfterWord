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
import { useNotes } from "@/features/notes/hooks/useNotes";
import { CAPTURE_MODES, openNote } from "@/features/notes/open-note";
import { useNoteFontSize } from "@/features/settings/stores/settings.store";
import { htmlToPlain, pageLabel, splitQuotes } from "@/shared/utils/note-text";
import { plural } from "@/shared/utils/plural";
import { pressed as pressFeedback } from "@/theme/motion";
import { radius } from "@/theme/radius";
import { bookCoverWidth, buttonSize, iconSize, inputSize, noteCardPeek } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { noteText, quoteText, textStyles } from "@/theme/typography";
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
          style={({ pressed }) => [styles.shelfItem, pressed && pressFeedback.shrink]}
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

function Hero({ book, lastNote, notePages }: { book: Book; lastNote?: Date; notePages: (number | null)[] }) {
  const pageSheet = useRef<SheetRef>(null);
  return (
    <Card style={styles.hero}>
      <Pressable accessibilityRole="button" accessibilityLabel={book.title} onPress={() => openBook(book.id)} style={({ pressed }) => [styles.heroRow, pressed && styles.pressed]}>
        <BookCover title={book.title} cover={book.coverImageUri} width={bookCoverWidth.lg} />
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
        <ProgressBar book={book} notePages={notePages} right={lastNote && `last note ${ago(lastNote)}`} />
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
        <text.icon size={iconSize.md} color={colors.textSecondary} />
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
            <View style={styles.cardText}>
              {quote && (
                <AppText style={[styles.mark, { color: colors.primary }]} accessible={false}>
                  {"“"}
                </AppText>
              )}
              <AppText
                numberOfLines={5}
                style={quote ? quoteText(size) : noteText(size)}
              >
                {text}
              </AppText>
            </View>
            <View style={styles.cardFooter}>
              {book && <BookCover title="" cover={book.coverImageUri} width={bookCoverWidth["2xs"]} />}
              <AppText variant="caption" muted numberOfLines={1} style={styles.flex}>
                {book?.title}
              </AppText>
              {note.pageNumber && (
                <AppText variant="caption" muted>
                  {pageLabel(note.pageNumber)}
                </AppText>
              )}
              <AppText variant="caption" muted>
                {ago(note.createdAt)}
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
  content: { gap: spacing.xl, paddingTop: spacing.sm },
  inset: { marginHorizontal: spacing.base },
  section: { gap: spacing.md },
  shelf: { gap: spacing.md, paddingHorizontal: spacing.base },
  shelfItem: { width: bookCoverWidth.md, gap: spacing.xs },
  hero: { marginHorizontal: spacing.base },
  heroRow: { flexDirection: "row", gap: spacing.base },
  composer: { flexDirection: "row", alignItems: "center", height: inputSize.md, borderRadius: radius.full, paddingRight: spacing.xs },
  composerText: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, alignSelf: "stretch", paddingLeft: spacing.base },
  composerIcon: { width: buttonSize.md, height: buttonSize.md, alignItems: "center", justifyContent: "center" },
  card: { justifyContent: "space-between" },
  cardText: { gap: spacing.xs },
  mark: { ...textStyles.quoteMark, marginBottom: -spacing.md },
  cardFooter: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  summary: { textAlign: "center", marginTop: spacing.base },
});
