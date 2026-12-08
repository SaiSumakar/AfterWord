import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";

import { AppText, EmptyState, Header, Screen, SearchBar, SettingsButton, useTabBarSpace } from "@/components/ui";
import { container } from "@/di/container";
import type { SearchResults } from "@/domain/repositories/search.repository";
import { showError } from "@/features/books/book-ui";
import { BookCover } from "@/features/books/components/BookCover";
import { openNote } from "@/features/notes/open-note";
import { spacing } from "@/theme/spacing";
import { fontFamily } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

export default function SearchScreen() {
  const colors = useColors();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);

  const tabBarSpace = useTabBarSpace();
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  // Runs on every visit too, so edited or deleted notes do not linger in the results.
  useFocusEffect(useCallback(() => {
    if (!query) input.current?.focus();
    let stale = false;
    container.searchService
      .search(query)
      .then((found) => !stale && setResults(found))
      .catch(showError);
    return () => {
      stale = true;
    };
  }, [query]));

  const none = query.trim() && results && !results.books.length && !results.notes.length;

  return (
    <Screen>
      <Header title="Search" right={<SettingsButton />} />
      <SearchBar inputRef={input} value={query} onChangeText={setQuery} placeholder="Search books and notes" />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}>
        {!query.trim() && <EmptyState logo title="Find a book or a thought" />}
        {none ? <EmptyState title="Nothing found" /> : null}

        {!!results?.books.length && <AppText variant="cardTitle">Books</AppText>}
        {results?.books.map((book) => (
          <Pressable
            key={book.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/books/[id]", params: { id: book.id } })}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <BookCover title={book.title} cover={book.coverImageUri} width={40} />
            <View style={styles.flex}>
              <AppText numberOfLines={1}>{book.title}</AppText>
              <AppText variant="bodySmall" muted>
                {book.authors.join(", ")}
              </AppText>
            </View>
          </Pressable>
        ))}

        {!!results?.notes.length && <AppText variant="cardTitle">Notes</AppText>}
        {results?.notes.map((note) => (
          <Pressable
            key={note.id}
            accessibilityRole="button"
            onPress={() => openNote({ id: note.id })}
            style={({ pressed }) => [styles.note, { backgroundColor: colors.surface }, pressed && styles.pressed]}
          >
            {/* Matches arrive wrapped in [[ ]], so every odd piece is a hit. */}
            <AppText>
              {note.snippet.split(/\[\[|\]\]/).map((piece, index) => (
                <AppText
                  key={index}
                  style={index % 2 ? { color: colors.primaryText, fontFamily: fontFamily.app.bold } : undefined}
                >
                  {piece}
                </AppText>
              ))}
            </AppText>
            <AppText variant="caption" muted>
              {[note.bookTitle, note.pageNumber && `p. ${note.pageNumber}`].filter(Boolean).join(" · ")}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  content: { padding: spacing.base, gap: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  note: { padding: spacing.md, borderRadius: 12, gap: spacing.xs },
});
