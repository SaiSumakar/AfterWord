import { Plus } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Sheet, SheetInput, type SheetRef, openSheet } from "@/components/Sheet";
import { AppText, BackButton, Button, Header, Screen } from "@/components/ui";
import type { Tag } from "@/domain/entities/tag";
import { showError } from "@/features/books/book-ui";
import { useTags } from "@/features/tags/hooks/useTags";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { TAG_COLORS } from "@/theme/tag_colors";
import { useColors } from "@/theme/useColors";

export default function TagsScreen() {
  const colors = useColors();
  const { tags, fetchTags, createTag, updateTag, deleteTag } = useTags();
  const [editing, setEditing] = useState<Tag | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const sheet = useRef<SheetRef>(null);

  useEffect(() => {
    fetchTags().catch(showError);
  }, [fetchTags]);

  const open = (tag: Tag | null) => {
    setEditing(tag);
    setName(tag?.name ?? "");
    setColor(tag?.color ?? null);
    openSheet(sheet);
  };

  const save = async () => {
    Keyboard.dismiss();
    try {
      if (editing) await updateTag(editing.id, { name, color });
      else await createTag({ name, color });
      sheet.current?.dismiss();
    } catch (error) {
      showError(error);
    }
  };

  const remove = (tag: Tag) =>
    Alert.alert(`Delete "${tag.name}"?`, "It is removed from all notes. The notes stay.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          sheet.current?.dismiss();
          deleteTag(tag.id).catch(showError);
        },
      },
    ]);

  return (
    <Screen>
      <Header title="Tags" left={<BackButton />} />
      <ScrollView contentContainerStyle={styles.content}>
        {tags.map((tag) => (
          <Pressable key={tag.id} accessibilityRole="button" onPress={() => open(tag)} style={styles.row}>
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
          onChangeText={setName}
          placeholder="Tag name"
          autoFocus={!editing}
          returnKeyType="done"
        />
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
        {editing && <Button secondary title="Delete tag" onPress={() => remove(editing)} />}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.base, gap: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  dot: { width: 12, height: 12, borderRadius: radius.full },
  colors: { flexDirection: "row", flexWrap: "wrap", rowGap: spacing.md },
  swatchCell: { width: "20%", alignItems: "center" }, // five per row
  swatch: { width: 40, height: 40, borderRadius: radius.full, borderWidth: 3 },
});
