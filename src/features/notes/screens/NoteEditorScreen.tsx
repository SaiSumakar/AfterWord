import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from "expo-router";
import { ArrowLeft, Camera, Hash, ImagePlus, Images, Plus, Quote, Trash2, X, BookOpen } from "lucide-react-native";
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from "react";
import {
  Alert,
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Sheet, SheetInput, SheetRow, type SheetRef } from "@/components/Sheet";
import { Chip, IconButton } from "@/components/ui";
import type { NoteWithDetails } from "@/domain/entities/note";
import { showError } from "@/features/books/book-ui";
import { useBooks } from "@/features/books/hooks/useBooks";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { useNoteFontSize } from "@/features/settings/stores/settings.store";
import { useTags } from "@/features/tags/hooks/useTags";
import { htmlToPlain, textToHtml } from "@/shared/utils/note-text";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { fontFamily } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

const DURATION = 220;

type Params = {
  id?: string;
  bookId?: string;
  x?: string;
  y?: string;
  width?: string;
  height?: string;
};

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

  return (
    <GestureHandlerRootView style={styles.flex}>
      <BottomSheetModalProvider>
        <Editor params={params} note={held} />
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

type Photo = { id?: string; uri: string };

const snapshot = (...fields: unknown[]) => JSON.stringify(fields);

function Editor({ params, note }: { params: Params; note?: NoteWithDetails }) {
  const colors = useColors();
  const noteSize = useNoteFontSize();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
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
  const [quote, setQuote] = useState(note?.referenceText ?? "");
  const [page, setPage] = useState(note?.pageNumber?.toString() ?? "");
  const [tagIds, setTagIds] = useState(note?.tags.map((t) => t.id) ?? []);
  const [photos, setPhotos] = useState<Photo[]>(note?.images ?? []);
  const [showQuote, setShowQuote] = useState(!!note?.referenceText);
  const [showPage, setShowPage] = useState(!!note?.pageNumber);
  const [newTag, setNewTag] = useState("");
  const [persisted, setPersisted] = useState(!!note);
  const [saved, setSaved] = useState(() =>
    snapshot(title, body, quote, page, tagIds, photos.map((p) => p.uri)),
  );

  const noteId = useRef(note?.id);
  const busy = useRef(false);
  const discarded = useRef(false);
  const bodyRef = useRef<ComponentRef<typeof TextInput>>(null);
  const bookSheet = useRef<SheetRef>(null);
  const tagSheet = useRef<SheetRef>(null);
  const photoSheet = useRef<SheetRef>(null);

  // Expand out of the pressed card; collapse back into it on close.
  const progress = useSharedValue(0);
  const from = {
    x: Number(params.x ?? window.width / 2),
    y: Number(params.y ?? window.height / 2),
    width: Number(params.width ?? 0),
    height: Number(params.height ?? 0),
  };
  // Scale the whole page rather than resizing it: resizing reflows the body to nothing.
  const frame = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6], [0, 1], "clamp"),
    borderRadius: interpolate(progress.value, [0, 1], [radius.lg * 4, 0]),
    transform: [
      { translateX: (from.x + from.width / 2 - window.width / 2) * (1 - progress.value) },
      { translateY: (from.y + from.height / 2 - window.height / 2) * (1 - progress.value) },
      { scaleX: interpolate(progress.value, [0, 1], [from.width / window.width, 1]) },
      { scaleY: interpolate(progress.value, [0, 1], [from.height / window.height, 1]) },
    ],
  }));

  const isNew = !note;
  useEffect(() => {
    progress.set(withTiming(1, { duration: DURATION }));
    fetchTags().catch(showError);
    if (!isNew) return;
    const timer = setTimeout(() => bodyRef.current?.focus(), DURATION);
    return () => clearTimeout(timer);
  }, [progress, fetchTags, isNew]);

  /** Writes unsaved changes. Throws if the note cannot be saved as it is. */
  const save = async () => {
    const current = snapshot(title, body, quote, page, tagIds, photos.map((p) => p.uri));
    if (discarded.current || current === saved) return;

    const hasText = !!(title.trim() || body.trim() || quote.trim());
    // Nothing typed or attached on a new note: leave without creating it.
    if (!noteId.current && !hasText && !photos.length && !tagIds.length && !page) return;
    if (!hasText) throw new Error("Add a title, some text or a quote to save this note.");

    const fields = {
      title,
      content: textToHtml(body),
      referenceText: quote,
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
    setSaved(snapshot(title, body, quote, page, tagIds, result.images.map((p) => p.uri)));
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

  // Every way out (back button, hardware back) saves first, then collapses.
  usePreventRemove(true, async ({ data }) => {
    if (busy.current) return;
    busy.current = true;
    const leave = () => {
      busy.current = true;
      Keyboard.dismiss();
      progress.set(withTiming(0, { duration: DURATION }));
      setTimeout(() => navigation.dispatch(data.action), DURATION);
    };
    try {
      await save();
      leave();
    } catch (error) {
      busy.current = false;
      Alert.alert("Note not saved", error instanceof Error ? error.message : String(error), [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard changes", style: "destructive", onPress: leave },
      ]);
    }
  });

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

  const addPhotos = async (source: "camera" | "library") => {
    photoSheet.current?.dismiss();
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

  const toggleTag = (id: string) =>
    setTagIds((ids) => (ids.includes(id) ? ids.filter((t) => t !== id) : [...ids, id]));

  const addTag = async () => {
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
    <Animated.View style={[styles.frame, { backgroundColor: colors.background }, frame]}>
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.flex, { paddingTop: insets.top }]}
      >
        <View style={styles.bar}>
          <IconButton icon={ArrowLeft} label="Save and close" onPress={() => router.back()} />
          <View style={styles.bookChip}>
            {/* A saved note cannot move to another book. */}
            <Chip
              selected
              label={book?.title ?? "Choose book"}
              onPress={persisted ? undefined : () => bookSheet.current?.present()}
            />
          </View>
          <IconButton icon={Trash2} label="Delete note" onPress={remove} />
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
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
          {showQuote && (
            <View style={[styles.quote, { borderColor: colors.primary }]}>
              <TextInput
                value={quote}
                onChangeText={setQuote}
                placeholder="Quote from the book"
                placeholderTextColor={colors.textTertiary}
                multiline
                style={[styles.body, noteText, { color: colors.textSecondary }]}
              />
            </View>
          )}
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
          <View style={styles.meta}>
            {showPage && (
              <TextInput
                value={page}
                onChangeText={setPage}
                placeholder="Page"
                accessibilityLabel="Page number"
                placeholderTextColor={colors.textTertiary}
                keyboardType="number-pad"
                style={[styles.page, text, { backgroundColor: colors.surfaceSecondary }]}
              />
            )}
            {tags
              .filter((t) => tagIds.includes(t.id))
              .map((t) => (
                <Chip key={t.id} label={t.name} color={t.color} onPress={() => tagSheet.current?.present()} />
              ))}
          </View>
        </ScrollView>

        <View style={[styles.bar, styles.toolbar, { borderColor: colors.border, paddingBottom: insets.bottom }]}>
          <IconButton icon={Quote} label="Add quote" onPress={() => setShowQuote(true)} />
          <IconButton icon={ImagePlus} label="Add photo" onPress={() => photoSheet.current?.present()} />
          <IconButton icon={Hash} label="Tags" onPress={() => tagSheet.current?.present()} />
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
      <Sheet ref={tagSheet} title="Tags">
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
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  frame: { flex: 1, overflow: "hidden" },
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
  quote: { borderLeftWidth: 3, paddingLeft: spacing.md },
  body: { fontFamily: fontFamily.reading.regular },
  bodyArea: { minHeight: 200 },
  meta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  page: { minWidth: 80, borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
});
