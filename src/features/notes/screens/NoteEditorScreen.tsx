import { Image } from "expo-image";
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from "expo-router";
import { ArrowLeft, BookOpen, Camera, EllipsisVertical, Hash, ImagePlus, Images, Mic, Plus, Quote, Trash2, X } from "lucide-react-native";
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from "react";
import {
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

import { showDialog } from "@/components/Dialog";
import { Sheet, SheetInput, SheetRow, type SheetRef, openSheet, useSheetOpen } from "@/components/Sheet";
import { AppText, Chip, IconButton, Screen } from "@/components/ui";
import type { NoteWithDetails } from "@/domain/entities/note";
import { showError } from "@/features/books/book-ui";
import { useBooks } from "@/features/books/hooks/useBooks";
import { PhotoViewer } from "@/features/notes/components/PhotoViewer";
import { useNotes } from "@/features/notes/hooks/useNotes";
import { openNote } from "@/features/notes/open-note";
import { pickPhotos as pick } from "@/features/notes/pick-photos";
import { VoiceCard } from "@/features/notes/voice/VoiceCard";
import { recordVoice } from "@/features/notes/voice/VoiceRecorder";
import { pendingSave, trackSave } from "@/features/notes/pending-saves";
import { haptics } from "@/features/settings/haptics";
import { useNoteFontSize } from "@/features/settings/stores/settings.store";
import { useTags } from "@/features/tags/hooks/useTags";
import { htmlToPlain, joinQuotes, splitQuotes, textToHtml } from "@/shared/utils/note-text";
import { pressed as pressFeedback } from "@/theme/motion";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { borderWidth, buttonSize, iconSize, noteEditor, photoAspectRatio } from "@/theme/sizes";
import { noteText as noteTextStyle, quoteText, textStyles } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

type Params = {
  id?: string;
  bookId?: string;
  /** A photo to start the note with, taken before the editor opened. */
  photo?: string;
  /** A voice clip to start the note with, and its length in milliseconds. */
  audio?: string;
  audioMs?: string;
};

export default function NoteEditorScreen() {
  const params = useLocalSearchParams<Params>();
  const { notes, fetchNoteById } = useNotes();
  const { books, fetchBooks } = useBooks();
  const note = params.id ? notes.find((n) => n.id === params.id) : undefined;
  // A note reopened while it is still saving would load stale, so wait for the save.
  const [saving, setSaving] = useState(() => pendingSave(params.id));
  useEffect(() => {
    void saving?.then(() => setSaving(undefined));
  }, [saving]);
  // Held so that deleting the note does not unmount the editor before it closes.
  const [held, setHeld] = useState(saving ? undefined : note);
  if (!saving && note && !held) setHeld(note);
  const ready = !saving && (!params.id || held) && books.length > 0;

  useEffect(() => {
    if (!books.length) fetchBooks().catch(showError);
    if (params.id && !held && !saving) {
      fetchNoteById(params.id).catch((error) => {
        showError(error);
        router.back();
      });
    }
  }, [books.length, fetchBooks, params.id, held, saving, fetchNoteById]);

  if (!ready) return null;

  return <Editor params={params} note={held} />;
}

type Photo = { id?: string; uri: string };
type Clip = { id?: string; uri: string; durationMs: number };

type Draft = {
  noteId?: string;
  bookId: string;
  title: string;
  body: string;
  quotes: string[];
  page: string;
  tagIds: string[];
  photos: Photo[];
  clips: Clip[];
};

// What the user typed in a save that failed, until the editor is reopened with it.
let failedDraft: Draft | undefined;

const snapshot = (d: Omit<Draft, "noteId" | "bookId">) =>
  JSON.stringify([d.title, d.body, d.quotes, d.page, d.tagIds, d.photos.map((p) => p.uri), d.clips.map((c) => c.uri)]);

function reportFailedSave(error: unknown, draft: Draft) {
  showDialog("Note not saved", error instanceof Error ? error.message : String(error), [
    { text: "Discard changes", style: "destructive" },
    {
      text: "Reopen",
      onPress: () => {
        failedDraft = draft;
        openNote(draft.noteId ? { id: draft.noteId } : { bookId: draft.bookId });
      },
    },
  ]);
}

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
  const { tags, createTag } = useTags();

  const [draft] = useState(() =>
    failedDraft && failedDraft.noteId === note?.id ? failedDraft : undefined,
  );
  useEffect(() => {
    if (draft) failedDraft = undefined;
  }, [draft]);
  const [bookId, setBookId] = useState(() => {
    const latest = [...notes].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
    return (
      note?.bookId ??
      draft?.bookId ??
      params.bookId ??
      latest?.bookId ??
      (books.find((b) => b.status === "CURRENTLY_READING") ?? books[0]).id
    );
  });
  const [stored] = useState(() => ({
    title: note?.title ?? "",
    body: htmlToPlain(note?.content ?? null),
    quotes: splitQuotes(note?.referenceText ?? null),
    page: note?.pageNumber?.toString() ?? "",
    tagIds: note?.tags.map((t) => t.id) ?? [],
    photos: (note?.images ?? []) as Photo[],
    clips: (note?.audio ?? []) as Clip[],
  }));
  const start = draft ?? stored;
  const [title, setTitle] = useState(start.title);
  const [body, setBody] = useState(start.body);
  const [quotes, setQuotes] = useState(start.quotes);
  const [page, setPage] = useState(start.page);
  const [tagIds, setTagIds] = useState(start.tagIds);
  // A failed save may already have deleted some stored photos.
  const [photos, setPhotos] = useState(() => [
    ...start.photos.filter((p) => !p.id || stored.photos.some((s) => s.id === p.id)),
    ...(params.photo && !note ? [{ uri: params.photo }] : []),
  ]);
  const [clips, setClips] = useState<Clip[]>(() => [
    ...start.clips.filter((c) => !c.id || stored.clips.some((s) => s.id === c.id)),
    ...(params.audio && !note ? [{ uri: params.audio, durationMs: Number(params.audioMs) || 0 }] : []),
  ]);
  const [showPage, setShowPage] = useState(!!start.page);
  const [newTag, setNewTag] = useState("");
  const [tagError, setTagError] = useState("");
  const [viewing, setViewing] = useState<number | null>(null);
  const [persisted, setPersisted] = useState(!!note);
  const [saved, setSaved] = useState(() => snapshot(stored));

  const noteId = useRef(note?.id);
  // Each photo or clip this visit stored: its local uri → the id it was stored as.
  const storedAs = useRef(new Map<string, string>());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const discarded = useRef(false);
  // Whether this visit stored anything, for the "saved" haptic on leaving.
  const wrote = useRef(false);
  const bodyRef = useRef<ComponentRef<typeof TextInput>>(null);
  const bookSheet = useRef<SheetRef>(null);
  const tagSheet = useRef<SheetRef>(null);
  const photoSheet = useRef<SheetRef>(null);
  const menuSheet = useRef<SheetRef>(null);

  const isNew = !note;

  const current = { title, body, quotes, page, tagIds, photos, clips };
  const currentSnapshot = snapshot(current);
  const dirty = currentSnapshot !== saved;
  const hasText = !!(title.trim() || body.trim() || joinQuotes(quotes));
  const hasAttachment = photos.length > 0 || clips.length > 0;

  /**
   * Queues a write of unsaved changes. Throws straight away if the note cannot be
   * saved as it is; the returned promise rejects if writing fails.
   */
  const save = () => {
    if (discarded.current || !dirty) return;

    const referenceText = joinQuotes(quotes);
    // Nothing typed or attached on a new note: leave without creating it.
    if (!noteId.current && !hasText && !hasAttachment && !tagIds.length && !page) return;
    if (!hasText && !hasAttachment) {
      throw new Error("Add a title, some text, a quote, a photo or a voice note to save this note.");
    }
    const totalPages = books.find((b) => b.id === bookId)?.totalPages;
    if (page && !(Number.isInteger(Number(page)) && Number(page) > 0)) {
      throw new Error("Page number should be a whole number above 0.");
    }
    if (totalPages && Number(page) > totalPages) {
      throw new Error(`This book has only ${totalPages} pages.`);
    }

    const write = async () => {
      const fields = {
        title,
        content: textToHtml(body),
        referenceText,
        pageNumber: page ? Number(page) : null,
        tags: tagIds,
      };
      // A save queued behind another runs with the lists from when it was queued, so what the
      // earlier one stored is sent as kept, not stored twice.
      const known = storedAs.current;
      const isNewFile = (item: { id?: string; uri: string }) => !item.id && !known.has(item.uri);
      const idOf = (item: { id?: string; uri: string }) => item.id ?? known.get(item.uri) ?? [];
      const imageUris = photos.filter(isNewFile).map((p) => p.uri);
      const retainedImageIds = photos.flatMap(idOf);
      const audio = clips.filter(isNewFile).map(({ uri, durationMs }) => ({ uri, durationMs }));
      const retainedAudioIds = clips.flatMap(idOf);
      const result = noteId.current
        ? await updateNoteWithImages({
            note: { id: noteId.current, ...fields },
            retainedImageIds,
            imageUris,
            retainedAudioIds,
            audio,
          })
        : imageUris.length || audio.length
          ? await createNoteWithImages({ note: { bookId, ...fields }, imageUris, audio })
          : await createNote({ bookId, ...fields });

      noteId.current = result.id;
      wrote.current = true;
      setPersisted(true);
      // New rows come last, in the order they were sent.
      const added = <T extends { id: string }>(rows: T[], uris: string[]) =>
        rows.slice(rows.length - uris.length).forEach((row, i) => known.set(uris[i], row.id));
      added(result.images, imageUris);
      added(result.audio, audio.map((c) => c.uri));
      // Autosave runs while editing: swap in the stored copies, and keep what was added or
      // removed during this write as it is.
      const swap = <T extends { id?: string; uri: string }>(list: T[], rows: T[]) => {
        const byId = new Map(rows.map((row) => [row.id, row]));
        return list.map((item) => byId.get(item.id ?? known.get(item.uri)) ?? item);
      };
      setPhotos((list) => swap(list, result.images));
      setClips((list) => swap(list, result.audio));
      setSaved(snapshot({ ...current, photos: result.images, clips: result.audio }));
    };

    // One write at a time, so a new note cannot be created twice.
    queue.current = queue.current.catch(() => {}).then(write);
    if (noteId.current) trackSave(noteId.current, queue.current);
    return queue.current;
  };

  const saveInBackground = useEffectEvent(async () => {
    try {
      await save();
    } catch (error) {
      console.warn("Note not saved yet", error); // reported when the editor is closed
    }
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") void saveInBackground();
    });
    return () => sub.remove();
  }, []);
  // Autosave a stored note once typing pauses, so "Saved" stays true while it is open.
  // A new note waits until it is left: once stored it can no longer change book.
  useEffect(() => {
    if (!dirty || !persisted) return;
    const timer = setTimeout(() => void saveInBackground(), 1000);
    return () => clearTimeout(timer);
  }, [currentSnapshot, dirty, persisted]);

  // One quiet tick when the editor closes having saved, not on every autosave.
  useEffect(() => {
    const pending = queue;
    const stored = wrote;
    const gone = discarded;
    return () => {
      void pending.current.then(() => {
        if (stored.current && !gone.current) haptics.noteSaved();
      }, () => {});
    };
  }, []);

  /** Deletes the note once any write in progress has finished, then runs `close`. */
  const deleteNow = async (close: () => void) => {
    try {
      await queue.current.catch(() => {});
      if (noteId.current) {
        await deleteNote(noteId.current);
        haptics.deleted();
      }
      discarded.current = true;
      close();
    } catch (error) {
      showError(error);
    }
  };

  // Leaving closes at once and saves behind. Only a note that cannot be saved holds the page.
  const [leaving, setLeaving] = useState<Parameters<typeof navigation.dispatch>[0] | null>(null);

  usePreventRemove(dirty && !leaving, ({ data }) => {
    Keyboard.dismiss();
    try {
      save()?.catch((error) =>
        reportFailedSave(error, { noteId: noteId.current, bookId, ...current }),
      );
      setLeaving(data.action);
    } catch (error) {
      // Emptied after an autosave: the stored note would otherwise keep its old text.
      if (noteId.current && !hasText && !hasAttachment) {
        showDialog("Delete this empty note?", undefined, [
          { text: "Keep editing", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: () => void deleteNow(() => setLeaving(data.action)) },
        ]);
        return;
      }
      showDialog("Note not saved", error instanceof Error ? error.message : String(error), [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard changes", style: "destructive", onPress: () => setLeaving(data.action) },
      ]);
    }
  });
  // Runs after the block above has been lifted, so the action is not intercepted twice.
  useEffect(() => {
    if (leaving) navigation.dispatch(leaving);
  }, [leaving, navigation]);

  const remove = () =>
    showDialog("Delete this note?", "It cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void deleteNow(() => router.back()) },
    ]);

  const pickPhotos = async (source: "camera" | "library") => {
    const uris = await pick(source);
    setPhotos((list) => [...list, ...uris.map((uri) => ({ uri }))]);
  };

  // A note started from a photo keeps the keyboard down, so the photo stays in view.
  const focusBody = isNew && !params.photo && !params.audio;
  useEffect(() => {
    if (!focusBody) return;
    const timer = setTimeout(() => bodyRef.current?.focus(), 300); // after the page transition
    return () => clearTimeout(timer);
  }, [focusBody]);

  const addVoice = async () => {
    Keyboard.dismiss();
    const clip = await recordVoice();
    if (clip) setClips((list) => [...list, clip]);
  };

  // A recording cannot be taken again, so removing one asks first.
  const removeClip = (uri: string) =>
    showDialog("Remove this voice note?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => setClips((list) => list.filter((c) => c.uri !== uri)) },
    ]);

  const addQuote = () =>
    // One empty box at a time.
    setQuotes((list) => (list.at(-1) === "" ? list : [...list, ""]));

  const removeQuote = (index: number) => {
    const clear = () => setQuotes((list) => list.filter((_, i) => i !== index));
    if (!quotes[index].trim()) return clear();
    showDialog("Remove this quote?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: clear },
    ]);
  };

  const addPhotos = (source: "camera" | "library") =>
    photoSheet.current?.dismiss(() => void pickPhotos(source));

  const toggleTag = (id: string) => {
    haptics.tagToggled();
    setTagIds((ids) => (ids.includes(id) ? ids.filter((t) => t !== id) : [...ids, id]));
  };

  const addTag = async () => {
    Keyboard.dismiss();
    try {
      const tag = await createTag({ name: newTag });
      toggleTag(tag.id);
      setNewTag("");
    } catch (error) {
      // Shown in the sheet: a dialog would wait for it to close.
      console.warn(error);
      setTagError(error instanceof Error ? error.message : String(error));
    }
  };

  const book = books.find((b) => b.id === bookId);
  const text = { color: colors.textPrimary };
  const noteText = noteTextStyle(noteSize);
  const active = (on: boolean) => (on ? colors.primaryText : colors.textPrimary);

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" automaticOffset enabled={!sheetOpen} style={styles.flex}>
        <View style={styles.bar}>
          <IconButton icon={ArrowLeft} label="Save and close" onPress={() => router.back()} />
          <View style={styles.bookChip}>
            {/* A saved note cannot move to another book, so it shows the title as plain text. */}
            {persisted ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`Open ${book?.title ?? "book"}`}
                disabled={!book}
                hitSlop={spacing.sm}
                onPress={() => book && router.push({ pathname: "/books/[id]", params: { id: book.id } })}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <AppText variant="bodySmall" numberOfLines={1} style={{ color: colors.primaryText }}>
                  {book?.title}
                </AppText>
              </Pressable>
            ) : (
              <Chip selected dropdown label={book?.title ?? "Choose book"} onPress={() => openSheet(bookSheet)} />
            )}
            {persisted && (
              // Kept in the layout while hidden, so the bar does not jump as it toggles.
              <AppText
                variant="caption"
                muted
                accessibilityLiveRegion="polite"
                accessibilityElementsHidden={dirty}
                importantForAccessibility={dirty ? "no-hide-descendants" : "auto"}
                style={dirty && styles.hidden}
              >
                Saved
              </AppText>
            )}
          </View>
          <IconButton icon={EllipsisVertical} label="Note options" onPress={() => openSheet(menuSheet)} />
        </View>

        <KeyboardAwareScrollView
          bottomOffset={120}
          enabled={!sheetOpen}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {photos.map((photo, index) => (
            <View key={photo.uri}>
              <Pressable
                accessibilityRole="imagebutton"
                accessibilityLabel={`View photo ${index + 1}`}
                onPress={() => {
                  Keyboard.dismiss();
                  setViewing(index);
                }}
              >
                <Image source={photo.uri} style={styles.photo} contentFit="cover" />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                onPress={() => setPhotos((list) => list.filter((p) => p.uri !== photo.uri))}
                style={[styles.removePhoto, { backgroundColor: colors.surface }]}
              >
                <X size={iconSize.sm} color={colors.textPrimary} />
              </Pressable>
            </View>
          ))}
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Title"
            accessibilityLabel="Title"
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
                accessibilityLabel={`Quote ${index + 1}`}
                placeholderTextColor={colors.textTertiary}
                multiline
                style={[styles.flex, quoteText(noteSize), { color: colors.textSecondary }]}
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
            accessibilityLabel="Note"
            placeholderTextColor={colors.textTertiary}
            multiline
            scrollEnabled={false}
            textAlignVertical="top"
            style={[styles.body, noteText, text]}
          />
          {/* Recordings sit below the writing, like Keep, so they never mix with photos. */}
          {clips.map((clip) => (
            <VoiceCard key={clip.uri} uri={clip.uri} durationMs={clip.durationMs} onRemove={() => removeClip(clip.uri)} />
          ))}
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
                  <Text style={[styles.pageLabel, { color: colors.primaryText }]}>p.</Text>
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
                    <X size={iconSize.sm} color={colors.textSecondary} />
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
          {/* Tinted while the note uses that feature. */}
          <IconButton icon={Quote} label="Add quote" color={active(quotes.length > 0)} onPress={addQuote} />
          <IconButton
            icon={ImagePlus}
            label={photos.length ? `Add photo, ${photos.length} attached` : "Add photo"}
            color={active(photos.length > 0)}
            onPress={() => openSheet(photoSheet)}
          />
          <IconButton
            icon={Mic}
            label={clips.length ? `Record voice note, ${clips.length} attached` : "Record voice note"}
            color={active(clips.length > 0)}
            onPress={() => void addVoice()}
          />
          <IconButton
            icon={Hash}
            label={tagIds.length ? `Tags, ${tagIds.length} selected` : "Tags"}
            color={active(tagIds.length > 0)}
            onPress={() => openSheet(tagSheet)}
          />
          <IconButton icon={BookOpen} label="Page number" color={active(showPage)} onPress={() => setShowPage(true)} />
        </View>
      </KeyboardAvoidingView>

      {viewing !== null && (
        <PhotoViewer uris={photos.map((p) => p.uri)} start={viewing} onClose={() => setViewing(null)} />
      )}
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
      <Sheet ref={tagSheet} title="Tags" onDismiss={() => {
        setNewTag("");
        setTagError("");
      }}>
        <SheetInput
          value={newTag}
          onChangeText={(value) => {
            setNewTag(value);
            setTagError("");
          }}
          placeholder="New tag"
          returnKeyType="done"
          onSubmitEditing={() => newTag.trim() && addTag()}
        />
        {!!tagError && (
          <AppText variant="bodySmall" accessibilityLiveRegion="polite" style={{ color: colors.error }}>
            {tagError}
          </AppText>
        )}
        {newTag.trim() !== "" && <SheetRow icon={Plus} label={`Create "${newTag.trim()}"`} onPress={addTag} />}
        {tags.map((t) => (
          <SheetRow key={t.id} label={t.name} selected={tagIds.includes(t.id)} onPress={() => toggleTag(t.id)} />
        ))}
      </Sheet>
      <Sheet ref={menuSheet} title="Note">
        <SheetRow icon={Trash2} destructive label="Delete note" onPress={() => menuSheet.current?.dismiss(remove)} />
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
  toolbar: { justifyContent: "space-around", borderTopWidth: borderWidth.hairline },
  bookChip: { flex: 1, alignItems: "center", gap: spacing.xxs },
  hidden: { opacity: 0 },
  pressed: pressFeedback.dim,
  content: { padding: spacing.lg, gap: spacing.md },
  photo: { width: "100%", aspectRatio: photoAspectRatio, borderRadius: radius.md },
  removePhoto: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    width: buttonSize.xs,
    height: buttonSize.xs,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  title: textStyles.noteTitle,
  quote: { flexDirection: "row", alignItems: "flex-start", borderLeftWidth: borderWidth.thick, paddingLeft: spacing.md },
  body: { ...textStyles.readingBody, minHeight: noteEditor.bodyMinHeight },
  meta: { alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.base, paddingVertical: spacing.sm },
  page: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
  },
  pageLabel: textStyles.label,
  pageInput: { ...textStyles.bodySmall, minWidth: noteEditor.pageInputMinWidth, paddingVertical: spacing.xs },
});
