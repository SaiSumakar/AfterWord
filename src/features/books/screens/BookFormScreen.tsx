import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppText, Button, Chip, Header, IconButton, Input, Screen } from "@/components/ui";
import { BOOK_STATUSES, type BookStatus } from "@/domain/entities/book";
import { deleteCover, showError, STATUS_LABELS } from "@/features/books/book-ui";
import { BookCover } from "@/features/books/components/BookCover";
import { useBooks } from "@/features/books/hooks/useBooks";
import { saveImage } from "@/infrastructure/storage/image-storage";
import { spacing } from "@/theme/spacing";

/** Add a book, or edit one when `id` is passed. `isbn` comes from the scanner. */
export default function BookFormScreen() {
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

  const digits = isbn.replace(/[\s-]/g, "");
  const duplicate = digits ? books.find((b) => b.isbn === digits && b.id !== book?.id) : undefined;

  const pickCover = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images" });
    if (!result.canceled) setCover(result.assets[0].uri);
  };

  const save = async () => {
    setSaving(true);
    let newCover: string | null = null;
    try {
      // A freshly picked image is a temporary URI; copy it into app storage first.
      if (cover?.includes("://")) newCover = (await saveImage(cover)).fileName;
      const data = {
        title,
        authors: authors.split(","),
        totalPages: pages ? Number(pages) : null,
        isbn: isbn || null,
        status,
        coverImageUri: newCover ?? cover,
      };
      if (book) {
        await updateBook({ id: book.id, ...data });
        if (newCover) deleteCover(book.coverImageUri);
        router.back();
      } else {
        const created = await createBook(data);
        router.replace({ pathname: "/books/[id]", params: { id: created.id } });
      }
    } catch (error) {
      deleteCover(newCover);
      showError(error);
      setSaving(false);
    }
  };

  return (
    <Screen>
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <Header
        title={book ? "Edit book" : "Add book"}
        left={<IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} />}
      />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose cover image" onPress={pickCover} style={styles.cover}>
          <BookCover title="Add cover" cover={cover} width={120} />
        </Pressable>

        <Input placeholder="Title (required)" accessibilityLabel="Title" value={title} onChangeText={setTitle} />
        <Input placeholder="Authors, separated by commas" accessibilityLabel="Authors" value={authors} onChangeText={setAuthors} />
        <View style={styles.chips}>
          {BOOK_STATUSES.map((value) => (
            <Chip key={value} label={STATUS_LABELS[value]} selected={status === value} onPress={() => setStatus(value)} />
          ))}
        </View>
        <Input placeholder="Total pages" accessibilityLabel="Total pages" keyboardType="number-pad" value={pages} onChangeText={setPages} />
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

        <Button title={book ? "Save changes" : "Add to library"} disabled={saving || !title.trim() || !!duplicate} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.base, gap: spacing.md, paddingBottom: spacing["5xl"] },
  cover: { alignSelf: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  duplicate: { gap: spacing.sm },
});
