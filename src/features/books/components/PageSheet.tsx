import { useState, type Ref } from "react";
import { Keyboard } from "react-native";

import { showDialog } from "@/components/Dialog";
import { Sheet, SheetInput, type SheetRef } from "@/components/Sheet";
import { AppText, Button } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import { showError } from "@/features/books/book-ui";
import { useBooks } from "@/features/books/hooks/useBooks";
import { pageProgress } from "@/features/books/page-progress";
import { haptics } from "@/features/settings/haptics";
import { useColors } from "@/theme/useColors";

export function PageSheet({
  ref,
  book,
  onDone,
}: {
  ref: Ref<SheetRef>;
  book: Book;
  /** Close the sheet, then run `then`. */
  onDone: (then?: () => void) => void;
}) {
  const colors = useColors();
  const { updateBook } = useBooks();
  const [page, setPage] = useState<string | null>(null);
  // Only what the user typed is judged.
  const result = page === null ? null : pageProgress(page, book);

  const save = () => {
    if (result?.error !== undefined) return;
    Keyboard.dismiss();
    if (!result) return onDone();
    const { page: currentPage, startReading, askFinished } = result;
    if (currentPage !== book.currentPage) haptics.progressChanged();
    updateBook({ id: book.id, currentPage, ...(startReading && { status: "CURRENTLY_READING" }) }).catch(showError);
    onDone(
      askFinished
        ? () =>
            showDialog("Mark as finished?", `You reached the last page of ${book.title}.`, [
              { text: "Not yet", style: "cancel" },
              {
                text: "Finished",
                onPress: () =>
                  updateBook({ id: book.id, status: "FINISHED" }).then(haptics.bookFinished, showError),
              },
            ])
        : undefined,
    );
  };

  return (
    <Sheet ref={ref} title="Current page" onDismiss={() => setPage(null)}>
      <SheetInput
        keyboardType="number-pad"
        accessibilityLabel="Current page"
        value={page ?? String(book.currentPage)}
        onChangeText={setPage}
        selectTextOnFocus
        autoFocus
        submitBehavior="submit"
        onSubmitEditing={save}
      />
      {result?.error !== undefined && (
        <AppText variant="bodySmall" accessibilityLiveRegion="polite" style={{ color: colors.error }}>
          {result.error}
        </AppText>
      )}
      <Button title="Save" disabled={result?.error !== undefined} onPress={save} />
    </Sheet>
  );
}
