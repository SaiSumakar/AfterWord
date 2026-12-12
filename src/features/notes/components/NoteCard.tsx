import { Image } from "expo-image";
import { Mic } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { AppText, Card, Chip } from "@/components/ui";
import type { NoteWithDetails } from "@/domain/entities/note";
import { useNoteFontSize } from "@/features/settings/stores/settings.store";
import { openNote } from "@/features/notes/open-note";
import { formatDuration } from "@/features/notes/voice/duration";
import { htmlToPlain, splitQuotes } from "@/shared/utils/note-text";
import { radius } from "@/theme/radius";
import { borderWidth, iconSize, noteImageMaxHeight, photoAspectRatio } from "@/theme/sizes";
import { notePreviewStep, noteText, quoteText } from "@/theme/typography";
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
  const size = useNoteFontSize() - notePreviewStep;
  const body = htmlToPlain(note.content);
  const image = note.images[0];
  const meta = [
    bookTitle,
    note.pageNumber && `p. ${note.pageNumber}`,
    note.createdAt.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
  ]
    .filter(Boolean)
    .join(" · ");
  const quotes = splitQuotes(note.referenceText);
  const voiceMs = note.audio.reduce((sum, clip) => sum + clip.durationMs, 0);
  const voice = note.audio.length
    ? `${note.audio.length > 1 ? `${note.audio.length} voice notes · ` : ""}${formatDuration(voiceMs)}`
    : "";
  const summary = (note.title || body || quotes[0] || (image ? "Photo note" : voice ? "Voice note" : "Note")).slice(0, 80);

  return (
    <Card
      compact
      // One short label instead of every quote, tag and line being read out.
      accessibilityLabel={[summary, voice && `voice ${voice}`, meta].filter(Boolean).join(", ")}
      accessibilityHint="Opens the note"
      onPress={() => openNote({ id: note.id })}
    >
      {image && (
        <Image
          source={image.uri}
          contentFit="cover"
          transition={200}
          style={[styles.image, { aspectRatio: image.width && image.height ? image.width / image.height : photoAspectRatio }]}
        />
      )}
      {note.kind === "summary" && (
        <AppText variant="caption" style={{ color: colors.primaryText }}>
          Summary
        </AppText>
      )}
      {note.title && <AppText variant="cardTitle">{note.title}</AppText>}
      {quotes.map((quote, index) => (
        <View key={index} style={[styles.quote, { borderColor: colors.primary }]}>
          <AppText muted numberOfLines={4} style={quoteText(size)}>
            {quote}
          </AppText>
        </View>
      ))}
      {body !== "" && (
        <AppText numberOfLines={6} style={noteText(size)}>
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
      {voice !== "" && (
        <View style={styles.voice}>
          <Mic size={iconSize.sm} color={colors.textSecondary} />
          <AppText variant="caption" muted>
            {voice}
          </AppText>
        </View>
      )}
      <AppText variant="caption" muted numberOfLines={1}>
        {meta}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  image: { width: "100%", borderRadius: radius.sm, maxHeight: noteImageMaxHeight },
  quote: { borderLeftWidth: borderWidth.thick, paddingLeft: spacing.sm },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  voice: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
});
