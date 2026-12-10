import { Plus } from "lucide-react-native";
import { useRef, useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { showDialog } from "@/components/Dialog";
import { Sheet, SheetInput, type SheetRef, openSheet } from "@/components/Sheet";
import { AppText, BackButton, Button, Header, Screen } from "@/components/ui";
import type { Tag } from "@/domain/entities/tag";
import { showError } from "@/features/books/book-ui";
import { haptics } from "@/features/settings/haptics";
import { useTags } from "@/features/tags/hooks/useTags";
import { pressed as pressFeedback } from "@/theme/motion";
import { radius } from "@/theme/radius";
import { borderWidth, dotSize, rowHeight, swatchSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { TAG_COLORS } from "@/theme/tag_colors";
import { useColors } from "@/theme/useColors";

export default function TagsScreen() {
  const colors = useColors();
  const { tags, createTag, updateTag, deleteTag } = useTags();
  const [editing, setEditing] = useState<Tag | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const [error, setError] = useState("");
  const sheet = useRef<SheetRef>(null);

  const open = (tag: Tag | null) => {
    setEditing(tag);
    setName(tag?.name ?? "");
    setColor(tag?.color ?? null);
    setError("");
    openSheet(sheet);
  };

  const save = async () => {
    Keyboard.dismiss();
    try {
      if (editing) await updateTag(editing.id, { name, color });
      else {
        await createTag({ name, color });
        haptics.tagToggled();
      }
      sheet.current?.dismiss();
    } catch (error) {
      // Shown in the sheet: a dialog would wait for it to close.
      console.warn(error);
      setError(error instanceof Error ? error.message : String(error));
    }
  };

  const remove = (tag: Tag) =>
    showDialog(`Delete "${tag.name}"?`, "It is removed from all notes. The notes stay.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteTag(tag.id).then(haptics.tagToggled, showError);
        },
      },
    ]);

  return (
    <Screen>
      <Header title="Tags" left={<BackButton />} />
      <ScrollView contentContainerStyle={styles.content}>
        {tags.map((tag) => (
          <Pressable key={tag.id} accessibilityRole="button" onPress={() => open(tag)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <View style={[styles.dot, { backgroundColor: tag.color ?? colors.borderStrong }]} />
            <AppText>{tag.name}</AppText>
          </Pressable>
        ))}
        {!tags.length && <AppText muted>No tags yet.</AppText>}
        <Button secondary icon={Plus} title="New tag" onPress={() => open(null)} />
      </ScrollView>

      <Sheet ref={sheet} title={editing ? "Edit tag" : "New tag"}>
        <SheetInput
          value={name}
          onChangeText={(value) => {
            setName(value);
            setError("");
          }}
          placeholder="Tag name"
          autoFocus={!editing}
          returnKeyType="done"
        />
        {!!error && (
          <AppText variant="bodySmall" accessibilityLiveRegion="polite" style={{ color: colors.error }}>
            {error}
          </AppText>
        )}
        <View style={styles.colors}>
          {TAG_COLORS.map((value) => (
            <View key={value} style={styles.swatchCell}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Color ${value}`}
              accessibilityState={{ selected: color === value }}
              onPress={() => {
                Keyboard.dismiss();
                setColor(color === value ? null : value);
              }}
              style={[
                styles.swatch,
                { backgroundColor: value, borderColor: color === value ? colors.textPrimary : "transparent" },
              ]}
            />
            </View>
          ))}
        </View>
        <Button title="Save" disabled={!name.trim()} onPress={save} />
        {editing && <Button destructive title="Delete tag" onPress={() => sheet.current?.dismiss(() => remove(editing))} />}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.base, gap: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: rowHeight.sm },
  pressed: pressFeedback.dim,
  dot: { width: dotSize.md, height: dotSize.md, borderRadius: radius.full },
  colors: { flexDirection: "row", flexWrap: "wrap", rowGap: spacing.md, paddingVertical: spacing.md },
  swatchCell: { width: "25%", alignItems: "center" }, // five per row
  swatch: { width: swatchSize, height: swatchSize, borderRadius: radius.full, borderWidth: borderWidth.thick },
});
