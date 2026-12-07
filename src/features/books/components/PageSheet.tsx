import { useState, type Ref } from "react";
import { Keyboard } from "react-native";

import { Sheet, SheetInput, type SheetRef } from "@/components/Sheet";
import { Button } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import { showError } from "@/features/books/book-ui";
import { useBooks } from "@/features/books/hooks/useBooks";

export function PageSheet({
  ref,
  book,
  onDone,
}: {
  ref: Ref<SheetRef>;
  book: Book;
  onDone: () => void;
}) {
  const { updateBook } = useBooks();
  const [page, setPage] = useState<string | null>(null);

  const save = () => {
    Keyboard.dismiss();
    onDone();
    if (page) updateBook({ id: book.id, currentPage: Number(page) }).catch(showError);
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
        onSubmitEditing={save}
      />
      <Button title="Save" onPress={save} />
    </Sheet>
  );
}
