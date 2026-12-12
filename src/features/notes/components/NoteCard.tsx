import { Image } from "expo-image";
import { ImageOff, Mic } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, Card } from "@/components/ui";
import type { NoteWithDetails } from "@/domain/entities/note";
import { useNoteFontSize } from "@/features/settings/stores/settings.store";
import { estimateLines } from "@/features/notes/masonry";
import { openNote } from "@/features/notes/open-note";
import { formatDuration } from "@/features/notes/voice/duration";
import { htmlToPlain, pageLabel, splitQuotes } from "@/shared/utils/note-text";
import { radius } from "@/theme/radius";
import { card, dotSize, iconSize, notePhoto, photoAspectRatio } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { fontSize, notePreviewStep, noteText, quoteText, textStyles } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

/** What a card shows, shared by the card and its height estimate so they never disagree. */
function partsOf(note: NoteWithDetails) {
  const title = note.title?.trim() || null;
  const body = htmlToPlain(note.content).trim();
  const quotes = splitQuotes(note.referenceText).map((q) => q.trim()).filter(Boolean);
  const image = note.images[0];
  const words = !!(title || body || quotes.length);
  const voiceMs = note.audio.reduce((sum, clip) => sum + clip.durationMs, 0);
  const voice = note.audio.length
    ? `${note.audio.length > 1 ? `${note.audio.length} voice notes, ` : ""}${formatDuration(voiceMs)}`
    : "";
  return { title, body, quotes, image, words, voice };
}

const ratioOf = (image: { width: number | null; height: number | null }) =>
  image.width && image.height ? image.width / image.height : photoAspectRatio;

/**
 * Photo height in a card `width` wide: its own shape, but kept short beside the note's words
 * and allowed taller when the photo is the whole note. Wider than that, it is cropped.
 */
const photoHeight = (image: { width: number | null; height: number | null }, width: number, words: boolean) =>
  Math.min((width - card.paddingCompact * 2) / ratioOf(image), words ? notePhoto.withText : notePhoto.alone);

const BODY_LINES = 6;
const QUOTE_LINES = 4;

/**
 * About how tall a card will be at `width` (the card's outer width), for balancing columns.
 * Mirrors the layout below; it only needs to be close.
 */
export function estimateCardHeight(note: NoteWithDetails, width: number, size: number, bookTitle?: string) {
  const { title, body, quotes, image, words, voice } = partsOf(note);
  const inner = width - card.paddingCompact * 2;
  const line = noteText(size).lineHeight;
  const blocks = [
    note.kind === "summary" ? textStyles.caption.lineHeight : 0,
    title ? estimateLines(title, inner, fontSize.lg) * textStyles.cardTitle.lineHeight : 0,
    ...quotes.map((q) => Math.min(QUOTE_LINES, estimateLines(q, inner, size)) * line),
    body ? Math.min(BODY_LINES, estimateLines(body, inner, size)) * line : 0,
    image ? photoHeight(image, width, words) : 0,
    voice ? textStyles.caption.lineHeight : 0,
    note.tags.length ? textStyles.caption.lineHeight * Math.ceil(note.tags.length / 3) : 0,
    bookTitle || note.pageNumber ? textStyles.caption.lineHeight : 0,
  ].filter(Boolean);
  return card.paddingCompact * 2 + blocks.reduce((a, b) => a + b, 0) + spacing.sm * (blocks.length - 1);
}

export function NoteCard({
  note,
  width,
  bookTitle,
}: {
  note: NoteWithDetails;
  /** The card's width, so its photo gets an exact height. */
  width: number;
  /** Shown at the foot of the card; leave out where the book is already known. */
  bookTitle?: string;
}) {
  const colors = useColors();
  const size = useNoteFontSize() - notePreviewStep;
  const { title, body, quotes, image, words, voice } = partsOf(note);
  const [photoFailed, setPhotoFailed] = useState(false);
  const summary = note.kind === "summary";
  const label = (title || body || quotes[0] || (image ? "Photo note" : voice ? "Voice note" : "Note")).slice(0, 80);

  return (
    <Card
      compact
      // One short label instead of every quote, tag and line being read out.
      accessibilityLabel={[
        summary && "Summary",
        label,
        voice && `voice ${voice}`,
        bookTitle,
        note.pageNumber && `page ${note.pageNumber}`,
      ]
        .filter(Boolean)
        .join(", ")}
      accessibilityHint="Opens the note"
      onPress={() => openNote({ id: note.id })}
      style={summary && { borderColor: colors.primary }}
    >
      {summary && (
        <AppText variant="caption" style={{ color: colors.primaryText }}>
          Summary
        </AppText>
      )}
      {title && <AppText variant="cardTitle">{title}</AppText>}
      {quotes.map((quote, index) => (
        <AppText key={index} numberOfLines={QUOTE_LINES} style={[quoteText(size), { color: colors.textSecondary }]}>
          <AppText style={[quoteText(size), { color: colors.primary }]}>“</AppText>
          {quote}
        </AppText>
      ))}
      {body !== "" && (
        <AppText numberOfLines={BODY_LINES} style={noteText(size)}>
          {body}
        </AppText>
      )}
      {image &&
        (photoFailed ? (
          <View style={[styles.photoMissing, { backgroundColor: colors.surfaceSecondary }]}>
            <ImageOff size={iconSize.md} color={colors.textTertiary} accessibilityLabel="Photo could not be shown" />
          </View>
        ) : (
          <Image
            source={image.uri}
            contentFit="cover"
            transition={200}
            onError={() => setPhotoFailed(true)}
            style={[styles.photo, { height: photoHeight(image, width, words) }]}
          />
        ))}
      {voice !== "" && (
        <View style={styles.row}>
          <Mic size={iconSize.sm} color={colors.textSecondary} />
          <AppText variant="caption" muted>
            {voice}
          </AppText>
        </View>
      )}
      {note.tags.length > 0 && (
        <View style={styles.tags}>
          {note.tags.map((tag) => (
            <View key={tag.id} style={styles.row}>
              <View style={[styles.dot, { backgroundColor: tag.color ?? colors.textTertiary }]} />
              <AppText variant="caption" muted>
                {tag.name}
              </AppText>
            </View>
          ))}
        </View>
      )}
      {(bookTitle || note.pageNumber) && (
        <View style={styles.foot}>
          <AppText variant="caption" muted numberOfLines={1} style={styles.book}>
            {bookTitle}
          </AppText>
          {note.pageNumber && (
            <AppText variant="caption" muted style={styles.page}>
              {pageLabel(note.pageNumber)}
            </AppText>
          )}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  photo: { width: "100%", borderRadius: radius.sm },
  photoMissing: {
    height: notePhoto.withText / 2,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  tags: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.md, rowGap: spacing.xs },
  dot: { width: dotSize.sm - 2, height: dotSize.sm - 2, borderRadius: radius.full },
  foot: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  book: { flex: 1 },
  page: { fontVariant: ["tabular-nums"] },
});
