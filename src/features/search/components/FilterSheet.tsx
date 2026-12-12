import { BookOpen, ChevronRight, Image as ImageIcon, Quote } from "lucide-react-native";
import { useRef, type Ref } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { PickerSheet } from "@/components/PickerSheet";
import { Sheet, SheetRow, type SheetRef, openSheet } from "@/components/Sheet";
import { AppText, Button, Chip } from "@/components/ui";
import type { Book } from "@/domain/entities/book";
import type { Tag } from "@/domain/entities/tag";
import {
  NO_FILTERS,
  effectiveSort,
  filterCount,
  type SearchFilters,
  type SearchShow,
  type SearchSort,
} from "@/domain/search-filters";
import { pressed as pressFeedback } from "@/theme/motion";
import { iconSize, rowHeight } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

const SHOW_LABELS: Record<SearchShow, string> = {
  all: "All",
  books: "Books",
  notes: "Notes",
  summaries: "Summaries",
};

const SORT_LABELS: Record<SearchSort, string> = {
  best: "Best match",
  newest: "Newest",
  oldest: "Oldest",
};

/** A row that names a setting and its current value, and opens a list of choices. */
function ValueRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityHint="Opens a list of choices"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && pressFeedback.dim]}
    >
      <AppText style={styles.flex}>{label}</AppText>
      <AppText muted numberOfLines={1} style={styles.value}>
        {value}
      </AppText>
      <ChevronRight size={iconSize.sm} color={colors.textTertiary} />
    </Pressable>
  );
}

export function FilterSheet({
  ref,
  filters,
  onChange,
  typing,
  books,
  tags,
  notesOnly,
}: {
  ref: Ref<SheetRef>;
  filters: SearchFilters;
  onChange: (filters: SearchFilters) => void;
  /** Best match is only offered while there are words to rank by. */
  typing: boolean;
  books: Book[];
  tags: Tag[];
  /** For a list of notes with its own sort button: no Books choice and no Sort section. */
  notesOnly?: boolean;
}) {
  const sheet = useRef<SheetRef>(null);
  const bookPicker = useRef<SheetRef>(null);
  const tagPicker = useRef<SheetRef>(null);
  const set = (patch: Partial<SearchFilters>) => onChange({ ...filters, ...patch });
  const sort = effectiveSort(filters, typing);
  const book = books.find((b) => b.id === filters.bookId);
  const tagNames = tags.filter((t) => filters.tagIds.includes(t.id)).map((t) => t.name);
  // Hand the outer ref through, while keeping our own to close before opening a picker.
  const setRef = (value: SheetRef | null) => {
    sheet.current = value;
    if (typeof ref === "function") ref(value);
    else if (ref) ref.current = value;
  };
  const openPicker = (picker: typeof bookPicker) => sheet.current?.dismiss(() => openSheet(picker));

  return (
    <>
      <Sheet ref={setRef} title="Filters">
        <View style={styles.group}>
          <AppText variant="label" muted>
            Show
          </AppText>
          <View style={styles.chips}>
            {(Object.keys(SHOW_LABELS) as SearchShow[])
              .filter((show) => !notesOnly || show !== "books")
              .map((show) => (
              <Chip
                key={show}
                label={SHOW_LABELS[show]}
                selected={filters.show === show}
                // Books have no tags, photos or quotes, so those filters go with them.
                onPress={() =>
                  set(show === "books" ? { ...NO_FILTERS, show, sort: filters.sort } : { show })
                }
              />
            ))}
          </View>
        </View>

        {!notesOnly && (
        <View style={styles.group}>
          <AppText variant="label" muted>
            Sort
          </AppText>
          <View style={styles.chips}>
            {(Object.keys(SORT_LABELS) as SearchSort[])
              .filter((s) => typing || s !== "best")
              .map((s) => (
                <Chip key={s} label={SORT_LABELS[s]} selected={sort === s} onPress={() => set({ sort: s })} />
              ))}
          </View>
        </View>
        )}

        {filters.show !== "books" && (
          <View style={styles.rows}>
            <ValueRow label="Book" value={book?.title ?? "Any book"} onPress={() => openPicker(bookPicker)} />
            <ValueRow
              label="Tags"
              value={tagNames.length ? tagNames.join(", ") : "Any tag"}
              onPress={() => openPicker(tagPicker)}
            />
            <SheetRow label="Has a photo" checkbox selected={filters.hasImage} onPress={() => set({ hasImage: !filters.hasImage })} />
            <SheetRow label="Has a quote" checkbox selected={filters.hasQuote} onPress={() => set({ hasQuote: !filters.hasQuote })} />
          </View>
        )}

        {filterCount(filters) > 0 && (
          <Button secondary title="Clear filters" onPress={() => onChange({ ...NO_FILTERS, sort: filters.sort })} style={styles.clear} />
        )}
      </Sheet>

      <PickerSheet
        ref={bookPicker}
        title="Filter by book"
        allLabel="Any book"
        single
        items={books.map((b) => ({ id: b.id, label: b.title }))}
        selectedIds={filters.bookId ? [filters.bookId] : []}
        onChange={(ids) => {
          set({ bookId: ids[0] ?? null });
          bookPicker.current?.dismiss();
        }}
      />
      <PickerSheet
        ref={tagPicker}
        title="Filter by tag"
        allLabel="Any tag"
        items={tags.map((t) => ({ id: t.id, label: t.name }))}
        selectedIds={filters.tagIds}
        onChange={(tagIds) => set({ tagIds })}
      />
    </>
  );
}

const SHOW_CHIP = { books: "Books only", notes: "Notes only", summaries: "Summaries" } as const;

/** One removable chip per filter that is on. Renders nothing when none are. */
export function FilterChips({
  filters,
  onChange,
  books,
  tags,
}: {
  filters: SearchFilters;
  onChange: (filters: SearchFilters) => void;
  books: Book[];
  tags: Tag[];
}) {
  if (!filterCount(filters)) return null;
  const book = books.find((b) => b.id === filters.bookId);
  const set = (patch: Partial<SearchFilters>) => onChange({ ...filters, ...patch });
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.chipsScroll}
      contentContainerStyle={styles.activeChips}
    >
      {filters.show !== "all" && <Chip selected removable label={SHOW_CHIP[filters.show]} onPress={() => set({ show: "all" })} />}
      {book && <Chip selected removable icon={BookOpen} label={book.title} onPress={() => set({ bookId: null })} />}
      {tags
        .filter((tag) => filters.tagIds.includes(tag.id))
        .map((tag) => (
          <Chip
            key={tag.id}
            selected
            removable
            color={tag.color}
            label={tag.name}
            onPress={() => set({ tagIds: filters.tagIds.filter((id) => id !== tag.id) })}
          />
        ))}
      {filters.hasImage && <Chip selected removable icon={ImageIcon} label="Has a photo" onPress={() => set({ hasImage: false })} />}
      {filters.hasQuote && <Chip selected removable icon={Quote} label="Has a quote" onPress={() => set({ hasQuote: false })} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chipsScroll: { flexGrow: 0, marginTop: spacing.md },
  activeChips: { gap: spacing.sm, paddingHorizontal: spacing.base },
  flex: { flex: 1 },
  group: { gap: spacing.sm, marginBottom: spacing.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  rows: { marginBottom: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: rowHeight.md },
  value: { maxWidth: "55%" },
  clear: { marginTop: spacing.sm },
});
