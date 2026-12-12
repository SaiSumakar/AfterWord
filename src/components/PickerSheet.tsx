import { useState, type Ref } from "react";

import { Sheet, SheetRow, type SheetRef } from "./Sheet";
import { AppText, SearchBar } from "./ui";

/**
 * A sheet of 70% screen height with a search field, for ticking any number of items from a long list,
 * or with `single`, picking one.
 */
export function PickerSheet({
  ref,
  title,
  items,
  selectedIds,
  allLabel,
  onChange,
  single,
}: {
  ref: Ref<SheetRef>;
  title: string;
  items: { id: string; label: string }[];
  selectedIds: string[];
  /** The row that clears the choice. */
  allLabel: string;
  onChange: (ids: string[]) => void;
  /** One choice: rows show a tick, and a tap replaces the choice. */
  single?: boolean;
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  // Ticking every item counts as "All", so the All row lights up with them.
  const everything = !selectedIds.length || (!single && selectedIds.length === items.length);
  const shown = items.filter((item) => item.label.toLowerCase().includes(needle));

  return (
    <Sheet
      ref={ref}
      title={title}
      heightFraction={0.7}
      onDismiss={() => setQuery("")}
      pinned={
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${title.toLowerCase().replace("filter by ", "")}s`}
          style={{ marginHorizontal: 0 }}
        />
      }
    >
      {!needle && <SheetRow label={allLabel} checkbox={!single} selected={everything} onPress={() => onChange([])} />}
      {shown.map((item) => (
        <SheetRow
          key={item.id}
          label={item.label}
          checkbox={!single}
          selected={selectedIds.includes(item.id)}
          onPress={() =>
            single
              ? onChange([item.id])
              : onChange(selectedIds.includes(item.id) ? selectedIds.filter((id) => id !== item.id) : [...selectedIds, item.id])
          }
        />
      ))}
      {!!needle && !shown.length && <AppText muted>No matches</AppText>}
    </Sheet>
  );
}
