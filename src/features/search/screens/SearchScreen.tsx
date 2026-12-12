import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { BookOpen, History, Image as ImageIcon, Mic, Quote, SlidersHorizontal } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { type SheetRef, openSheet } from "@/components/Sheet";
import {
  AppText,
  BackButton,
  Button,
  Card,
  Chip,
  EmptyState,
  Header,
  Screen,
  SearchBar,
  SettingsButton,
  useTabBarSpace,
} from "@/components/ui";
import { container } from "@/di/container";
import type { NoteSearchResult, SearchResults } from "@/domain/repositories/search.repository";
import { NO_FILTERS, filterCount, isFiltered, type SearchFilters } from "@/domain/search-filters";
import { showError } from "@/features/books/book-ui";
import { BookCover } from "@/features/books/components/BookCover";
import { useBooks } from "@/features/books/hooks/useBooks";
import { openNote } from "@/features/notes/open-note";
import { FilterSheet } from "@/features/search/components/FilterSheet";
import { useSettingsStore } from "@/features/settings/stores/settings.store";
import { useTags } from "@/features/tags/hooks/useTags";
import { pressed as pressFeedback } from "@/theme/motion";
import { radius } from "@/theme/radius";
import { bookCoverWidth, buttonSize, iconSize, inputSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

/** How long typing must pause before searching, so results do not flicker. */
const DEBOUNCE_MS = 250;

const SHOW_CHIP = { books: "Books only", notes: "Notes only", summaries: "Summaries" } as const;

const unmark = (text: string) => text.replace(/\[\[|\]\]/g, "");

/** Text with [[ ]] hit markers, the hits marked as if with a highlighter. */
function Marked({ text, variant, muted, ...props }: { text: string } & React.ComponentProps<typeof AppText>) {
  const colors = useColors();
  return (
    <AppText variant={variant} muted={muted} {...props}>
      {/* Every odd piece is a hit. */}
      {text.split(/\[\[|\]\]/).map((piece, index) => (
        <AppText
          key={index}
          variant={variant}
          muted={muted}
          style={index % 2 ? { backgroundColor: colors.highlight, color: colors.textPrimary } : undefined}
        >
          {piece}
        </AppText>
      ))}
    </AppText>
  );
}

function SectionHead({ title, count }: { title: string; count: number }) {
  const colors = useColors();
  return (
    <View style={styles.sectionHead}>
      <AppText variant="label" muted numberOfLines={1} style={styles.shrink}>
        {title}
      </AppText>
      <AppText variant="label" style={[styles.count, { color: colors.textTertiary }]}>
        {count}
      </AppText>
    </View>
  );
}

function NoteResult({ note, showBook, onPress }: { note: NoteSearchResult & { summary?: boolean }; showBook: boolean; onPress: () => void }) {
  const colors = useColors();
  const detail = note.summary ? null : note.pageNumber ? `p. ${note.pageNumber}` : null;
  const meta = showBook || note.summary || detail;
  const cues = note.hasQuote || note.hasImage || note.hasVoice;
  return (
    <Card
      compact
      accessibilityLabel={[
        note.summary && "Summary",
        unmark(note.snippet) || note.title,
        showBook && note.bookTitle,
        detail,
      ]
        .filter(Boolean)
        .join(", ")}
      onPress={onPress}
      style={styles.note}
    >
      <View style={styles.top}>
        {note.snippet ? (
          <Marked numberOfLines={3} text={note.snippet} style={styles.flex} />
        ) : (
          <AppText muted style={styles.flex}>
            {note.hasVoice ? "Voice note" : note.hasImage ? "Photo" : "Untitled note"}
          </AppText>
        )}
        {/* What else the note holds, quietly, beside its first line. */}
        {cues && (
          <View style={styles.cues}>
            {note.hasQuote && <Quote size={iconSize.xs} color={colors.textTertiary} accessibilityLabel="Has a quote" />}
            {note.hasImage && <ImageIcon size={iconSize.xs} color={colors.textTertiary} accessibilityLabel="Has a photo" />}
            {note.hasVoice && <Mic size={iconSize.xs} color={colors.textTertiary} accessibilityLabel="Has a voice note" />}
          </View>
        )}
      </View>
      {meta && (
        <View style={styles.meta}>
          {showBook && <BookCover title={note.bookTitle} cover={note.bookCoverUri} width={bookCoverWidth["2xs"]} />}
          <AppText variant="caption" muted numberOfLines={1} style={styles.shrink}>
            {[showBook && note.bookTitle, detail].filter(Boolean).join(" · ")}
          </AppText>
          {note.summary && (
            <AppText variant="caption" style={{ color: colors.primaryText }}>
              {showBook ? "· Summary" : "Summary"}
            </AppText>
          )}
        </View>
      )}
    </Card>
  );
}

export default function SearchScreen() {
  // Set when opened from a book: that book is the starting filter.
  const { bookId: originBookId } = useLocalSearchParams<{ bookId?: string }>();
  const startFilters: SearchFilters = { ...NO_FILTERS, bookId: originBookId ?? null };
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState("");
  const [filters, setFilters] = useState(startFilters);
  const [results, setResults] = useState<(SearchResults & { key: string }) | null>(null);
  const filterSheet = useRef<SheetRef>(null);
  const tabBarSpace = useTabBarSpace();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { books } = useBooks();
  const { tags } = useTags();
  const recentSearches = useSettingsStore((s) => s.recentSearches);
  // Kept when a search is acted on (submitted or a result opened), not on every keystroke.
  const remember = () => void useSettingsStore.getState().addRecentSearch(query).catch(showError);

  const originBook = books.find((b) => b.id === originBookId);
  const filterBook = books.find((b) => b.id === filters.bookId);
  // Opened from a book with its filter removed: that book's notes still come first.
  const grouped = !!originBook && !filters.bookId;
  const typing = query.trim() !== "";
  const count = filterCount(filters);

  useEffect(() => {
    const timer = setTimeout(() => setSearched(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  // Runs on every visit too, so edited or deleted notes do not linger in the results.
  useFocusEffect(useCallback(() => {
    let stale = false;
    container.searchService
      .search(searched, filters)
      .then((found) => !stale && setResults({ ...found, key: JSON.stringify([searched, filters]) }))
      .catch(showError);
    return () => {
      stale = true;
    };
  }, [searched, filters]));

  // The book a search was opened from is where it starts, not a filter the user chose:
  // on its own it lists nothing, so the screen stays empty until they type or add one.
  const chosen = filters.bookId === originBookId ? { ...filters, bookId: null } : filters;
  // Until the first search for this text lands, the last results stay up.
  const shown = typing || isFiltered(chosen) ? results : null;
  // Only once the results are for exactly this text and these filters, or "no matches" flashes first.
  const none =
    !!shown &&
    shown.key === JSON.stringify([query.trim(), filters]) &&
    !shown.books.length &&
    !shown.notes.length &&
    !shown.summaries.length;

  const open = (id: string) => {
    if (typing) remember();
    openNote({ id });
  };
  const summaries = (shown?.summaries ?? []).map((n) => ({ ...n, summary: true }));
  const notes = shown?.notes ?? [];
  // The book is left off a note when it is the one being searched.
  const impliedBookId = filters.bookId ?? originBookId;
  const noteList = (list: typeof notes) =>
    list.map((note) => (
      <NoteResult key={note.id} note={note} showBook={note.bookId !== impliedBookId} onPress={() => open(note.id)} />
    ));

  const bookSection = !!shown?.books.length && (
    <View style={styles.section}>
      <SectionHead title="Books" count={shown.books.length} />
      {shown.books.map((book) => (
        <Pressable
          key={book.id}
          accessibilityRole="button"
          accessibilityLabel={`${book.title}, ${book.authors.join(", ")}`}
          onPress={() => {
            if (typing) remember();
            router.push({ pathname: "/books/[id]", params: { id: book.id } });
          }}
          style={({ pressed }) => [styles.bookRow, pressed && styles.pressed]}
        >
          <BookCover title={book.title} cover={book.coverImageUri} width={bookCoverWidth.xs} />
          <View style={styles.flex}>
            <Marked numberOfLines={1} text={book.titleMarked} />
            <Marked variant="bodySmall" muted numberOfLines={1} text={book.authorsMarked} />
          </View>
        </Pressable>
      ))}
    </View>
  );

  let noteSections;
  if (grouped) {
    const all = [...summaries, ...notes];
    const own = all.filter((n) => n.bookId === originBookId);
    const others = all.filter((n) => n.bookId !== originBookId);
    noteSections = (
      <>
        {!!own.length && (
          <View style={styles.section}>
            <SectionHead title={`From ${originBook.title}`} count={own.length} />
            {noteList(own)}
          </View>
        )}
        {!!others.length && (
          <View style={styles.section}>
            <SectionHead title={own.length ? "From other books" : "From your other books"} count={others.length} />
            {noteList(others)}
          </View>
        )}
      </>
    );
  } else {
    noteSections = (
      <>
        {!!summaries.length && (
          <View style={styles.section}>
            <SectionHead title={summaries.length === 1 ? "Summary" : "Summaries"} count={summaries.length} />
            {noteList(summaries)}
          </View>
        )}
        {!!notes.length && (
          <View style={styles.section}>
            <SectionHead title="Notes" count={notes.length} />
            {noteList(notes)}
          </View>
        )}
      </>
    );
  }

  // What "nothing found" says depends on what was asked.
  let emptyState = null;
  if (none) {
    if (typing) {
      emptyState = (
        <EmptyState
          title={filterBook ? `No matches in “${filterBook.title}”` : "No matches this time"}
          message={count ? "Try a different word, or fewer filters." : "Try a different word or search for something else."}
        />
      );
    } else if (count === 1 && filterBook) {
      emptyState = <EmptyState title="No notes in this book yet" />;
    } else {
      emptyState = (
        <EmptyState title="Nothing matches these filters">
          <Button secondary title="Clear filters" onPress={() => setFilters({ ...NO_FILTERS, sort: filters.sort })} />
        </EmptyState>
      );
    }
  }

  return (
    <Screen>
      {originBookId ? (
        <Header left={<BackButton />} title="Search" />
      ) : (
        <Header title="Search" right={<SettingsButton />} />
      )}
      <View style={styles.barRow}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={remember}
          autoFocus={!!originBookId}
          // The book chip below names the book, so the placeholder need not.
          placeholder={filterBook ? "Search this book" : "Search books and notes"}
          style={styles.bar}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={count ? `Filters, ${count} on` : "Filters"}
          onPress={() => openSheet(filterSheet)}
          style={({ pressed }) => [
            styles.filterButton,
            { backgroundColor: count ? colors.primaryLight : colors.surfaceSecondary },
            pressed && styles.pressed,
          ]}
        >
          <SlidersHorizontal size={iconSize.md} color={count ? colors.primaryText : colors.textSecondary} />
        </Pressable>
      </View>

      {count > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.chipsScroll}
          contentContainerStyle={styles.chips}
        >
          {filters.show !== "all" && (
            <Chip selected removable label={SHOW_CHIP[filters.show]} onPress={() => setFilters({ ...filters, show: "all" })} />
          )}
          {filterBook && (
            <Chip selected removable icon={BookOpen} label={filterBook.title} onPress={() => setFilters({ ...filters, bookId: null })} />
          )}
          {tags
            .filter((tag) => filters.tagIds.includes(tag.id))
            .map((tag) => (
              <Chip
                key={tag.id}
                selected
                removable
                color={tag.color}
                label={tag.name}
                onPress={() => setFilters({ ...filters, tagIds: filters.tagIds.filter((id) => id !== tag.id) })}
              />
            ))}
          {filters.hasImage && (
            <Chip selected removable icon={ImageIcon} label="Has a photo" onPress={() => setFilters({ ...filters, hasImage: false })} />
          )}
          {filters.hasQuote && (
            <Chip selected removable icon={Quote} label="Has a quote" onPress={() => setFilters({ ...filters, hasQuote: false })} />
          )}
        </ScrollView>
      )}

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: originBookId ? insets.bottom + spacing.lg : tabBarSpace },
        ]}
      >
        {!shown && !originBookId && recentSearches.length === 0 && <EmptyState logo title="Find a book or a thought" />}
        {!shown && !originBookId && recentSearches.length > 0 && (
          <View>
            <View style={styles.sectionHead}>
              <AppText variant="label" muted>
                Recent
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear recent searches"
                hitSlop={spacing.sm}
                onPress={() => void useSettingsStore.getState().clearRecentSearches().catch(showError)}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <AppText variant="label" style={{ color: colors.primaryText }}>
                  Clear
                </AppText>
              </Pressable>
            </View>
            {recentSearches.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityLabel={`Search for ${item}`}
                onPress={() => setQuery(item)}
                style={({ pressed }) => [styles.recent, pressed && styles.pressed]}
              >
                <History size={iconSize.sm} color={colors.textTertiary} />
                <AppText numberOfLines={1} style={styles.flex}>
                  {item}
                </AppText>
              </Pressable>
            ))}
          </View>
        )}
        {emptyState}

        {grouped ? (
          <>
            {noteSections}
            {bookSection}
          </>
        ) : (
          <>
            {bookSection}
            {noteSections}
          </>
        )}
      </ScrollView>

      <FilterSheet
        ref={filterSheet}
        filters={filters}
        onChange={setFilters}
        typing={typing}
        books={books}
        tags={tags}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  pressed: pressFeedback.dim,
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    marginTop: spacing.sm,
  },
  bar: { flex: 1, marginHorizontal: 0 },
  filterButton: {
    width: inputSize.md,
    height: inputSize.md,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  chipsScroll: { flexGrow: 0, marginTop: spacing.md },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.base },
  content: { padding: spacing.base, gap: spacing.xl },
  section: { gap: spacing.sm },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  count: { fontVariant: ["tabular-nums"] },
  bookRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: buttonSize.md },
  note: { gap: spacing.sm },
  top: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  cues: { flexDirection: "row", gap: spacing.sm, paddingTop: spacing.xs },
  meta: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  recent: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: buttonSize.md },
});
