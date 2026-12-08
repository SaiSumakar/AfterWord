import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Keyboard, Pressable, StyleSheet, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { AppText, Button, Chip, Header, IconButton, Input, Screen } from "@/components/ui";
import { BOOK_STATUSES, type BookStatus } from "@/domain/entities/book";
import { showError, STATUS_LABELS } from "@/features/books/book-ui";
import { BookCover } from "@/features/books/components/BookCover";
import { Pulse } from "@/features/books/components/Pulse";
import { useBooks } from "@/features/books/hooks/useBooks";
import { haptics } from "@/features/settings/haptics";
import { lookupISBN } from "@/infrastructure/books/isbn-lookup";
import { bookCoverWidth } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

/** Add a book, or edit one when `id` is passed. `isbn` comes from the scanner. */
export default function BookFormScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ id?: string; isbn?: string }>();
  const { books, createBook, updateBook } = useBooks();
  const book = books.find(({ id }) => id === params.id);

  const [title, setTitle] = useState(book?.title ?? "");
  const [authors, setAuthors] = useState(book?.authors.join(", ") ?? "");
  const [pages, setPages] = useState(book?.totalPages?.toString() ?? "");
  const [isbn, setIsbn] = useState(book?.isbn ?? params.isbn ?? "");
  const [status, setStatus] = useState<BookStatus>(book?.status ?? "WANT_TO_READ");
  const [cover, setCover] = useState(book?.coverImageUri ?? null);
  const [saving, setSaving] = useState(false);
  // Only a newly scanned book is looked up.
  const [lookup, setLookup] = useState<"loading" | "failed" | null>(() =>
    !params.id && params.isbn && !books.some((b) => b.isbn === params.isbn) ? "loading" : null,
  );

  const loading = lookup === "loading";

  useEffect(() => {
    if (!params.isbn || lookup !== "loading") return;
    // The skeleton is visual only.
    AccessibilityInfo.announceForAccessibility("Looking up book");
    lookupISBN(params.isbn).then((found) => {
      setLookup(found ? null : "failed");
      if (!found) return;
      // Never overwrite what was typed while waiting.
      setTitle((value) => value || (found.title ?? ""));
      // The authors field is comma separated, so a comma inside a name would split it.
      setAuthors((value) => value || (found.authors?.map((name) => name.replaceAll(",", "")).join(", ") ?? ""));
      setPages((value) => value || (found.totalPages?.toString() ?? ""));
      setCover((value) => value ?? found.coverUrl ?? null);
    });
  }, [params.isbn, lookup]);

  // Editing must not leave the current page past the end of the book.
  const pagesError =
    pages && !/^\d+$/.test(pages)
      ? "Enter the number of pages"
      : book && pages && Number(pages) < book.currentPage
        ? `You are on page ${book.currentPage}, so the book has at least that many pages.`
        : "";
  const digits = isbn.replace(/[\s-]/g, "");
  const duplicate = digits ? books.find((b) => b.isbn === digits && b.id !== book?.id) : undefined;

  const pickCover = async () => {
    Keyboard.dismiss();
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images" });
    if (!result.canceled) setCover(result.assets[0].uri);
  };

  const save = async () => {
    setSaving(true);
    try {
      const data = {
        title,
        authors: authors.split(","),
        totalPages: pages ? Number(pages) : null,
        isbn: isbn || null,
        status,
        coverImageUri: cover,
      };
      if (book) {
        await updateBook({ id: book.id, ...data });
        router.back();
      } else {
        const created = await createBook(data);
        haptics.bookAdded();
        router.replace({ pathname: "/books/[id]", params: { id: created.id } });
      }
    } catch (error) {
      showError(error);
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Header
        title={book ? "Edit book" : "Add book"}
        left={<IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} />}
      />
      <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose cover image" onPress={pickCover} style={styles.cover}>
          <Pulse active={loading && !cover}>
            <BookCover title={loading ? "" : "Add cover"} cover={cover} width={bookCoverWidth["2xl"]} />
          </Pulse>
        </Pressable>

        {lookup === "failed" && (
          <AppText muted accessibilityLiveRegion="polite">
            Couldn&apos;t fetch details. Enter them below.
          </AppText>
        )}

        <Pulse active={loading && !title}>
          <Input placeholder={loading ? "" : "Title (required)"} accessibilityLabel="Title" value={title} onChangeText={setTitle} />
        </Pulse>
        <Pulse active={loading && !authors}>
          <Input placeholder={loading ? "" : "Authors, separated by commas"} accessibilityLabel="Authors" value={authors} onChangeText={setAuthors} />
        </Pulse>
        <View style={styles.chips}>
          {BOOK_STATUSES.map((value) => (
            <Chip key={value} label={STATUS_LABELS[value]} selected={status === value} onPress={() => {
              Keyboard.dismiss();
              setStatus(value);
            }} />
          ))}
        </View>
        <Pulse active={loading && !pages}>
          <Input placeholder={loading ? "" : "Total pages"} accessibilityLabel="Total pages" keyboardType="number-pad" value={pages} onChangeText={setPages} />
        </Pulse>
        {!!pagesError && (
          <AppText variant="bodySmall" accessibilityLiveRegion="polite" style={{ color: colors.error }}>
            {pagesError}
          </AppText>
        )}
        <Input placeholder="ISBN" accessibilityLabel="ISBN" keyboardType="number-pad" value={isbn} onChangeText={setIsbn} />

        {duplicate && (
          <View style={styles.duplicate}>
            <AppText muted>Already in your library: {duplicate.title}</AppText>
            <Button
              secondary
              title="Open it"
              onPress={() => router.replace({ pathname: "/books/[id]", params: { id: duplicate.id } })}
            />
          </View>
        )}

        <Button title={book ? "Save changes" : "Add to library"} disabled={saving || !title.trim() || !!duplicate || !!pagesError} onPress={save} />
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.base, gap: spacing.md, paddingBottom: spacing["5xl"] },
  cover: { alignSelf: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  duplicate: { gap: spacing.sm },
});
