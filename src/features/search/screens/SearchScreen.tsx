import { router, useFocusEffect } from "expo-router";
import { History } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppText, Card, EmptyState, Header, Screen, SearchBar, SettingsButton, useTabBarSpace } from "@/components/ui";
import { container } from "@/di/container";
import type { SearchResults } from "@/domain/repositories/search.repository";
import { showError } from "@/features/books/book-ui";
import { BookCover } from "@/features/books/components/BookCover";
import { openNote } from "@/features/notes/open-note";
import { useSettingsStore } from "@/features/settings/stores/settings.store";
import { pressed as pressFeedback } from "@/theme/motion";
import { bookCoverWidth, buttonSize, iconSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { fontFamily } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

/** How long typing must pause before searching, so results do not flicker. */
const DEBOUNCE_MS = 250;

/** Text with [[ ]] hit markers, the hits drawn in the accent colour. */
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
          style={index % 2 ? { color: colors.primaryText, fontFamily: fontFamily.app.bold } : undefined}
        >
          {piece}
        </AppText>
      ))}
    </AppText>
  );
}

export default function SearchScreen() {
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState("");
  const [results, setResults] = useState<(SearchResults & { query: string }) | null>(null);
  const tabBarSpace = useTabBarSpace();
  const colors = useColors();
  const recentSearches = useSettingsStore((s) => s.recentSearches);
  // Kept when a search is acted on (submitted or a result opened), not on every keystroke.
  const remember = () => void useSettingsStore.getState().addRecentSearch(query).catch(showError);

  useEffect(() => {
    const timer = setTimeout(() => setSearched(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  // Runs on every visit too, so edited or deleted notes do not linger in the results.
  useFocusEffect(useCallback(() => {
    let stale = false;
    container.searchService
      .search(searched)
      .then((found) => !stale && setResults({ ...found, query: searched }))
      .catch(showError);
    return () => {
      stale = true;
    };
  }, [searched]));

  // Until the first search for this text lands, the last results stay up.
  const shown = query.trim() ? results : null;
  // Only once the results are for exactly this text, or "no matches" flashes before they land.
  const none =
    !!shown &&
    shown.query === query.trim() &&
    !shown.books.length &&
    !shown.notes.length &&
    !shown.summaries.length;

  return (
    <Screen>
      <Header title="Search" right={<SettingsButton />} />
      <SearchBar
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={remember}
        placeholder="Search books and notes"
        style={styles.bar}
      />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}>
        {!query.trim() && recentSearches.length === 0 && <EmptyState logo title="Find a book or a thought" />}
        {!query.trim() && recentSearches.length > 0 && (
          <View>
            <View style={styles.recentHeader}>
              <AppText variant="cardTitle">Recent</AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear recent searches"
                hitSlop={spacing.sm}
                onPress={() => void useSettingsStore.getState().clearRecentSearches().catch(showError)}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <AppText variant="bodySmall" style={{ color: colors.primaryText }}>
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
        {none ? <EmptyState title="No matches this time" message="Try a different word or search for something else." /> : null}

        {!!shown?.books.length && <AppText variant="cardTitle">Books</AppText>}
        {shown?.books.map((book) => (
          <Pressable
            key={book.id}
            accessibilityRole="button"
            accessibilityLabel={`${book.title}, ${book.authors.join(", ")}`}
            onPress={() => {
              remember();
              router.push({ pathname: "/books/[id]", params: { id: book.id } });
            }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <BookCover title={book.title} cover={book.coverImageUri} width={bookCoverWidth.xs} />
            <View style={styles.flex}>
              <Marked numberOfLines={1} text={book.titleMarked} />
              <Marked variant="bodySmall" muted text={book.authorsMarked} />
            </View>
          </Pressable>
        ))}

        {!!shown?.summaries.length && <AppText variant="cardTitle">Summaries</AppText>}
        {shown?.summaries.map((summary) => (
          <Card
            key={summary.id}
            compact
            accessibilityLabel={`Summary of ${summary.bookTitle}`}
            onPress={() => {
              remember();
              openNote({ id: summary.id });
            }}
            style={styles.note}
          >
            <Marked text={summary.snippet} />
            <AppText variant="caption" muted>
              {summary.bookTitle}
            </AppText>
          </Card>
        ))}

        {!!shown?.notes.length && <AppText variant="cardTitle">Notes</AppText>}
        {shown?.notes.map((note) => (
          <Card
            key={note.id}
            compact
            onPress={() => {
              remember();
              openNote({ id: note.id });
            }}
            style={styles.note}
          >
            <Marked text={note.snippet} />
            <AppText variant="caption" muted>
              {[note.bookTitle, note.pageNumber && `p. ${note.pageNumber}`].filter(Boolean).join(" · ")}
            </AppText>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: { marginTop: spacing.sm },
  pressed: pressFeedback.dim,
  content: { padding: spacing.base, gap: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  note: { gap: spacing.xs },
  recentHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  recent: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: buttonSize.md },
});
