import { Image } from "expo-image";
import { useRef, type ComponentRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText, Chip } from "@/components/ui";
import type { NoteWithDetails } from "@/domain/entities/note";
import { useNoteFontSize } from "@/features/settings/stores/settings.store";
import { openNote } from "@/features/notes/open-note";
import { htmlToPlain } from "@/shared/utils/note-text";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

export function NoteCard({
  note,
  bookTitle,
}: {
  note: NoteWithDetails;
  bookTitle?: string;
}) {
  const colors = useColors();
  // Cards are previews: one step smaller than the editor.
  const size = useNoteFontSize() - 2;
  const noteText = { fontSize: size, lineHeight: size * 1.5 };
  const ref = useRef<ComponentRef<typeof View>>(null);
  const body = htmlToPlain(note.content);
  const image = note.images[0];
  const meta = [
    bookTitle,
    note.pageNumber && `p. ${note.pageNumber}`,
    note.createdAt.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      onPress={() => openNote(ref, { id: note.id })}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      {image && (
        <Image
          source={image.uri}
          contentFit="cover"
          style={[styles.image, { aspectRatio: (image.width ?? 4) / (image.height ?? 3) }]}
        />
      )}
      {note.title && <AppText variant="cardTitle">{note.title}</AppText>}
      {note.referenceText && (
        <View style={[styles.quote, { borderColor: colors.primary }]}>
          <AppText muted numberOfLines={4} style={noteText}>
            {note.referenceText}
          </AppText>
        </View>
      )}
      {body !== "" && (
        <AppText numberOfLines={6} style={noteText}>
          {body}
        </AppText>
      )}
      {note.tags.length > 0 && (
        <View style={styles.tags}>
          {note.tags.map((tag) => (
            <Chip key={tag.id} label={tag.name} color={tag.color} />
          ))}
        </View>
      )}
      <AppText variant="caption" muted numberOfLines={1}>
        {meta}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.sm,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  image: { width: "100%", borderRadius: radius.sm, maxHeight: 180 },
  quote: { borderLeftWidth: 3, paddingLeft: spacing.sm },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
});
