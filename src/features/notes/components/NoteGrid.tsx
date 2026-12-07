import { StyleSheet, View } from "react-native";

import type { NoteWithDetails } from "@/domain/entities/note";
import { spacing } from "@/theme/spacing";

import { NoteCard } from "./NoteCard";

/** Two-column masonry. Render inside a ScrollView. */
export function NoteGrid({
  notes,
  bookTitles,
}: {
  notes: NoteWithDetails[];
  bookTitles?: Map<string, string>;
}) {
  // shortcut: renders every card and alternates columns; move to FlashList masonry when lists get slow.
  return (
    <View style={styles.grid}>
      {[0, 1].map((column) => (
        <View key={column} style={styles.column}>
          {notes
            .filter((_, index) => index % 2 === column)
            .map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                bookTitle={bookTitles?.get(note.bookId)}
              />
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
