import { StyleSheet, View, useWindowDimensions } from "react-native";

import type { NoteWithDetails } from "@/domain/entities/note";
import { balanceColumns } from "@/features/notes/masonry";
import { useNoteFontSize } from "@/features/settings/stores/settings.store";
import { spacing } from "@/theme/spacing";
import { notePreviewStep } from "@/theme/typography";

import { NoteCard, estimateCardHeight } from "./NoteCard";

/** Two-column masonry; each card goes to the shorter column. Render inside a ScrollView. */
export function NoteGrid({
  notes,
  bookTitles,
}: {
  notes: NoteWithDetails[];
  bookTitles?: Map<string, string>;
}) {
  const { width } = useWindowDimensions();
  const size = useNoteFontSize() - notePreviewStep;
  const cardWidth = (width - spacing.base * 2 - spacing.md) / 2;
  const columns = balanceColumns(notes, (note) =>
    estimateCardHeight(note, cardWidth, size, bookTitles?.get(note.bookId)),
  );
  // shortcut: renders every card; move to FlashList masonry when lists get slow.
  return (
    <View style={styles.grid}>
      {columns.map((column, index) => (
        <View key={index} style={styles.column}>
          {column.map((note) => (
            <NoteCard key={note.id} note={note} width={cardWidth} bookTitle={bookTitles?.get(note.bookId)} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.base },
  column: { flex: 1, gap: spacing.md },
});
