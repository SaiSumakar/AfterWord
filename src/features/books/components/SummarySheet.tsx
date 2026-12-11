import { useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import { create } from "zustand";

import { Sheet, SheetInput, type SheetRef, openSheet } from "@/components/Sheet";
import { AppText, Button } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import { useNoteStore } from "@/features/notes/stores/note.store";
import { haptics } from "@/features/settings/haptics";
import { textToHtml } from "@/shared/utils/note-text";
import { plural } from "@/shared/utils/plural";
import { inputSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

type Prompt = { book: Book; title: string };

const usePrompt = create(() => ({
  prompt: null as Prompt | null,
  // Typed text per book, kept when the sheet is closed so "Later" never loses it.
  drafts: {} as Record<string, string>,
}));

/** Opens the summary sheet for a book. `title` is the sheet's heading. */
export function showSummaryPrompt(book: Book, title: string) {
  usePrompt.setState({ prompt: { book, title } });
}

/** Mounted once, at the root. */
export function SummarySheetHost() {
  const colors = useColors();
  const ref = useRef<SheetRef>(null);
  const prompt = usePrompt((s) => s.prompt);
  const bookId = prompt?.book.id;
  const draft = usePrompt((s) => (bookId ? (s.drafts[bookId] ?? "") : ""));
  const noteCount = useNoteStore(
    (s) => s.notes.filter((note) => note.bookId === bookId && note.kind === "note").length,
  );
  const [saving, setSaving] = useState(false);
  // Shown in the sheet: a dialog would wait for it to close.
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (prompt) openSheet(ref);
  }, [prompt]);

  const setDraft = (text: string) => {
    if (bookId) usePrompt.setState((s) => ({ drafts: { ...s.drafts, [bookId]: text } }));
  };

  const close = () => ref.current?.dismiss();

  const save = async () => {
    const content = textToHtml(draft);
    if (!bookId || !content || saving) return;
    setSaving(true);
    setError(null);
    try {
      await useNoteStore.getState().createNote({ bookId, content, kind: "summary" });
      haptics.noteSaved();
      setDraft("");
      close();
    } catch (e) {
      console.warn(e);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      ref={ref}
      title={prompt?.title ?? ""}
      closeButton
      onDismiss={() => {
        setError(null);
        usePrompt.setState({ prompt: null });
      }}
    >
      {noteCount > 0 && <AppText muted>You kept {plural(noteCount, "note")} along the way.</AppText>}
      <AppText>What will you take away from this book?</AppText>
      <SheetInput
        multiline
        autoFocus
        textAlignVertical="top"
        accessibilityLabel="Your summary"
        placeholder="A line, a feeling, an idea…"
        value={draft}
        onChangeText={setDraft}
        style={styles.input}
      />
      {error && (
        <AppText variant="bodySmall" accessibilityLiveRegion="polite" style={{ color: colors.error }}>
          {error}
        </AppText>
      )}
      <Button title="Save" disabled={!draft.trim() || saving} onPress={() => void save()} />
      <Button secondary title="Later" onPress={close} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // Room for a few lines, so it reads as a place to write more than a word.
  input: { minHeight: inputSize.lg * 2, paddingVertical: spacing.md },
});
