import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from "expo-router";
import { ArrowLeft, Camera, Hash, ImagePlus, Images, Plus, Quote, Trash2, X, BookOpen } from "lucide-react-native";
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from "react";
import {
  Alert,
  AppState,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  KeyboardAvoidingView,
  KeyboardAwareScrollView,
  useKeyboardState,
} from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Sheet, SheetInput, SheetRow, type SheetRef, openSheet, useSheetOpen } from "@/components/Sheet";
import { Chip, IconButton, Screen } from "@/components/ui";
import type { NoteWithDetails } from "@/domain/entities/note";
import { showError } from "@/features/books/book-ui";
import { useBooks } from "@/features/books/hooks/useBooks";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { useNoteFontSize } from "@/features/settings/stores/settings.store";
import { useTags } from "@/features/tags/hooks/useTags";
import { htmlToPlain, joinQuotes, splitQuotes, textToHtml } from "@/shared/utils/note-text";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { fontFamily } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

type Params = { id?: string; bookId?: string };

export default function NoteEditorScreen() {
  const params = useLocalSearchParams<Params>();
  const { notes, fetchNoteById } = useNotes();
  const { books, fetchBooks } = useBooks();
  const note = params.id ? notes.find((n) => n.id === params.id) : undefined;
  // Held so that deleting the note does not unmount the editor before it closes.
  const [held, setHeld] = useState(note);
  if (note && !held) setHeld(note);
  const ready = (!params.id || held) && books.length > 0;

  useEffect(() => {
    if (!books.length) fetchBooks().catch(showError);
    if (params.id && !held) {
      fetchNoteById(params.id).catch((error) => {
        showError(error);
        router.back();
      });
    }
  }, [books.length, fetchBooks, params.id, held, fetchNoteById]);

  if (!ready) return null;

  return <Editor params={params} note={held} />;
}

type Photo = { id?: string; uri: string };

const snapshot = (...fields: unknown[]) => JSON.stringify(fields);

function Editor({ params, note }: { params: Params; note?: NoteWithDetails }) {
  const colors = useColors();
  const noteSize = useNoteFontSize();
  const insets = useSafeAreaInsets();
  // While a sheet is open it owns the keyboard; the editor behind must not move.
  const sheetOpen = useSheetOpen();
  const keyboardOpen = useKeyboardState((state) => state.isVisible) && !sheetOpen;
  const navigation = useNavigation();
  const { notes, createNote, createNoteWithImages, updateNoteWithImages, deleteNote } = useNotes();
  const { books } = useBooks();
  const { tags, fetchTags, createTag } = useTags();

  const [bookId, setBookId] = useState(() => {
    const latest = [...notes].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
    return (
      note?.bookId ??
      params.bookId ??
      latest?.bookId ??
      (books.find((b) => b.status === "CURRENTLY_READING") ?? books[0]).id
    );
  });
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(htmlToPlain(note?.content ?? null));
  const [quotes, setQuotes] = useState(() => splitQuotes(note?.referenceText ?? null));
  const [page, setPage] = useState(note?.pageNumber?.toString() ?? "");
  const [tagIds, setTagIds] = useState(note?.tags.map((t) => t.id) ?? []);
  const [photos, setPhotos] = useState<Photo[]>(note?.images ?? []);
  const [showPage, setShowPage] = useState(!!note?.pageNumber);
  const [newTag, setNewTag] = useState("");
  const [persisted, setPersisted] = useState(!!note);
  const [saved, setSaved] = useState(() =>
    snapshot(title, body, quotes, page, tagIds, photos.map((p) => p.uri)),
  );

  const noteId = useRef(note?.id);
  const busy = useRef(false);
  const discarded = useRef(false);
  const bodyRef = useRef<ComponentRef<typeof TextInput>>(null);
  const bookSheet = useRef<SheetRef>(null);
  const tagSheet = useRef<SheetRef>(null);
  const photoSheet = useRef<SheetRef>(null);

  const isNew = !note;
  useEffect(() => {
    fetchTags().catch(showError);
    if (!isNew) return;
    const timer = setTimeout(() => bodyRef.current?.focus(), 300); // after the page transition
    return () => clearTimeout(timer);
  }, [fetchTags, isNew]);

  /** Writes unsaved changes. Throws if the note cannot be saved as it is. */
  const save = async () => {
    const current = snapshot(title, body, quotes, page, tagIds, photos.map((p) => p.uri));
    if (discarded.current || current === saved) return;

    const referenceText = joinQuotes(quotes);
    const hasText = !!(title.trim() || body.trim() || referenceText);
    // Nothing typed or attached on a new note: leave without creating it.
    if (!noteId.current && !hasText && !photos.length && !tagIds.length && !page) return;
    if (!hasText && !photos.length) {
      throw new Error("Add a title, some text, a quote or a photo to save this note.");
    }

    const fields = {
      title,
      content: textToHtml(body),
      referenceText,
      pageNumber: page ? Number(page) : null,
      tags: tagIds,
    };
    const imageUris = photos.filter((p) => !p.id).map((p) => p.uri);
    const result = noteId.current
      ? await updateNoteWithImages({
          note: { id: noteId.current, ...fields },
          retainedImageIds: photos.flatMap((p) => p.id ?? []),
          imageUris,
        })
      : imageUris.length
        ? await createNoteWithImages({ note: { bookId, ...fields }, imageUris })
        : await createNote({ bookId, ...fields });

    noteId.current = result.id;
    setPersisted(true);
    setPhotos(result.images);
    setSaved(snapshot(title, body, quotes, page, tagIds, result.images.map((p) => p.uri)));
  };

  const saveInBackground = useEffectEvent(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      await save();
    } catch (error) {
      console.warn("Note not saved yet", error); // reported when the editor is closed
    } finally {
      busy.current = false;
    }
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") void saveInBackground();
    });
    return () => sub.remove();
  }, []);

  // Leaving with unsaved changes saves first. An untouched note closes like any page.
  const [leaving, setLeaving] = useState<Parameters<typeof navigation.dispatch>[0] | null>(null);
  const dirty = snapshot(title, body, quotes, page, tagIds, photos.map((p) => p.uri)) !== saved;

  usePreventRemove(dirty && !leaving, async ({ data }) => {
    if (busy.current) return;
    busy.current = true;
    Keyboard.dismiss();
    try {
      await save();
      setLeaving(data.action);
    } catch (error) {
      Alert.alert("Note not saved", error instanceof Error ? error.message : String(error), [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard changes", style: "destructive", onPress: () => setLeaving(data.action) },
      ]);
    } finally {
      busy.current = false;
    }
  });
  // Runs after the block above has been lifted, so the action is not intercepted twice.
  useEffect(() => {
    if (leaving) navigation.dispatch(leaving);
  }, [leaving, navigation]);

  const remove = () =>
    Alert.alert("Delete this note?", "It cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            if (noteId.current) await deleteNote(noteId.current);
            discarded.current = true;
            router.back();
          } catch (error) {
            showError(error);
          }
        },
      },
    ]);

  const pickPhotos = async (source: "camera" | "library") => {
    try {
      if (source === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        return Alert.alert("Camera access is off", "Allow it in your device settings.");
      }
      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({ mediaTypes: "images" })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: "images",
              allowsMultipleSelection: true,
            });
      if (!result.canceled) {
        setPhotos((list) => [...list, ...result.assets.map(({ uri }) => ({ uri }))]);
      }
    } catch (error) {
      showError(error);
    }
  };

  const addQuote = () =>
    // One empty box at a time.
    setQuotes((list) => (list.at(-1) === "" ? list : [...list, ""]));

  const removeQuote = (index: number) => {
    const clear = () => setQuotes((list) => list.filter((_, i) => i !== index));
    if (!quotes[index].trim()) return clear();
    Alert.alert("Remove this quote?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: clear },
    ]);
  };

  const addPhotos = (source: "camera" | "library") =>
    photoSheet.current?.dismiss(() => void pickPhotos(source));

  const toggleTag = (id: string) =>
    setTagIds((ids) => (ids.includes(id) ? ids.filter((t) => t !== id) : [...ids, id]));

  const addTag = async () => {
    Keyboard.dismiss();
    try {
      const tag = await createTag({ name: newTag });
      toggleTag(tag.id);
      setNewTag("");
    } catch (error) {
      showError(error);
    }
  };

  const book = books.find((b) => b.id === bookId);
  const text = { color: colors.textPrimary };
  const noteText = { fontSize: noteSize, lineHeight: noteSize * 1.7 };

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" automaticOffset enabled={!sheetOpen} style={styles.flex}>
        <View style={styles.bar}>
          <IconButton icon={ArrowLeft} label="Save and close" onPress={() => router.back()} />
          <View style={styles.bookChip}>
            {/* A saved note cannot move to another book. */}
            <Chip
              selected
              label={book?.title ?? "Choose book"}
              onPress={persisted ? undefined : () => openSheet(bookSheet)}
            />
          </View>
          <IconButton icon={Trash2} label="Delete note" onPress={remove} />
        </View>

        <KeyboardAwareScrollView
          bottomOffset={120}
          enabled={!sheetOpen}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {photos.map((photo) => (
            <View key={photo.uri}>
              <Image source={photo.uri} style={styles.photo} contentFit="cover" />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                onPress={() => setPhotos((list) => list.filter((p) => p.uri !== photo.uri))}
                style={[styles.removePhoto, { backgroundColor: colors.surface }]}
              >
                <X size={18} color={colors.textPrimary} />
              </Pressable>
            </View>
          ))}
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Title"
            placeholderTextColor={colors.textTertiary}
            multiline
            style={[styles.title, text]}
          />
          {quotes.map((quote, index) => (
            <View key={index} style={[styles.quote, { borderColor: colors.primary }]}>
              <TextInput
                autoFocus={!quote}
                value={quote}
                onChangeText={(value) =>
                  setQuotes((list) => list.map((q, i) => (i === index ? value : q)))
                }
                placeholder="Quote from the book"
                placeholderTextColor={colors.textTertiary}
                multiline
                style={[styles.flex, styles.body, noteText, { color: colors.textSecondary }]}
              />
              <IconButton
                icon={X}
                label="Remove quote"
                color={colors.textTertiary}
                onPress={() => removeQuote(index)}
              />
            </View>
          ))}
          <TextInput
            ref={bodyRef}
            value={body}
            onChangeText={setBody}
            placeholder="Write your thought…"
            placeholderTextColor={colors.textTertiary}
            multiline
            scrollEnabled={false}
            textAlignVertical="top"
            style={[styles.body, noteText, styles.bodyArea, text]}
          />
        </KeyboardAwareScrollView>

        {/* Page and tags stay docked above the toolbar. */}
        {(showPage || tagIds.length > 0) && (
          <View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.meta}
            >
              {showPage && (
                <View style={[styles.page, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.pageLabel, { color: colors.primary }]}>p.</Text>
                  <TextInput
                    autoFocus={!page}
                    value={page}
                    onChangeText={setPage}
                    placeholder="—"
                    accessibilityLabel="Page number"
                    placeholderTextColor={colors.textTertiary}
                    keyboardType="number-pad"
                    style={[styles.pageInput, text]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove page number"
                    hitSlop={10}
                    onPress={() => {
                      setPage("");
                      setShowPage(false);
                    }}
                  >
                    <X size={16} color={colors.textSecondary} />
                  </Pressable>
                </View>
              )}
              {tags
                .filter((t) => tagIds.includes(t.id))
                .map((t) => (
                  <Chip key={t.id} label={t.name} color={t.color} onPress={() => openSheet(tagSheet)} />
                ))}
            </ScrollView>
          </View>
        )}

        <View style={[styles.bar, styles.toolbar, { borderColor: colors.border, paddingBottom: keyboardOpen ? 0 : insets.bottom }]}>
          <IconButton icon={Quote} label="Add quote" onPress={addQuote} />
          <IconButton icon={ImagePlus} label="Add photo" onPress={() => openSheet(photoSheet)} />
          <IconButton icon={Hash} label="Tags" onPress={() => openSheet(tagSheet)} />
          <IconButton icon={BookOpen} label="Page number" onPress={() => setShowPage(true)} />
        </View>
      </KeyboardAvoidingView>

      <Sheet ref={bookSheet} title="Book">
        {books.map((b) => (
          <SheetRow
            key={b.id}
            label={b.title}
            selected={b.id === bookId}
            onPress={() => {
              setBookId(b.id);
              bookSheet.current?.dismiss();
            }}
          />
        ))}
      </Sheet>
      <Sheet ref={tagSheet} title="Tags" onDismiss={() => setNewTag("")}>
        <SheetInput
          value={newTag}
          onChangeText={setNewTag}
          placeholder="New tag"
          returnKeyType="done"
          onSubmitEditing={() => newTag.trim() && addTag()}
        />
        {newTag.trim() !== "" && <SheetRow icon={Plus} label={`Create "${newTag.trim()}"`} onPress={addTag} />}
        {tags.map((t) => (
          <SheetRow key={t.id} label={t.name} selected={tagIds.includes(t.id)} onPress={() => toggleTag(t.id)} />
        ))}
      </Sheet>
      <Sheet ref={photoSheet} title="Add photo">
        <SheetRow icon={Camera} label="Take a photo" onPress={() => addPhotos("camera")} />
        <SheetRow icon={Images} label="Choose from gallery" onPress={() => addPhotos("library")} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.sm },
  toolbar: { justifyContent: "space-around", borderTopWidth: StyleSheet.hairlineWidth },
  bookChip: { flex: 1, alignItems: "center" },
  content: { padding: spacing.lg, gap: spacing.md },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.md },
  removePhoto: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: fontFamily.app.bold, fontSize: 22 },
  quote: { flexDirection: "row", alignItems: "flex-start", borderLeftWidth: 3, paddingLeft: spacing.md },
  body: { fontFamily: fontFamily.reading.regular },
  bodyArea: { minHeight: 200 },
  meta: { alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.base, paddingVertical: spacing.sm },
  page: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
  },
  pageLabel: { fontFamily: fontFamily.app.semibold, fontSize: 13 },
  pageInput: { minWidth: 36, paddingVertical: spacing.xs, fontFamily: fontFamily.app.regular, fontSize: 13 },
});
