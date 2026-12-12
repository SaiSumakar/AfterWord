import Constants from "expo-constants";
import { router } from "expo-router";
import { ChevronRight, Download, Hash, Upload } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";

import { showDialog } from "@/components/Dialog";
import { AppText, BackButton, Card, Chip, Header, Screen } from "@/components/ui";
import { container } from "@/di/container";
import type { ReadingFontSize, Theme } from "@/domain/settings/setting.types";
import { showError } from "@/features/books/book-ui";
import { useBookStore } from "@/features/books/stores/book.store";
import { ago } from "@/features/home/daily-notes";
import { useNoteStore } from "@/features/notes/stores/note.store";
import { haptics } from "@/features/settings/haptics";
import {
  THEMES,
  useNoteFontSize,
  useSettingsStore,
} from "@/features/settings/stores/settings.store";
import { useTags } from "@/features/tags/hooks/useTags";
import { useTagStore } from "@/features/tags/stores/tag.store";
import { plural } from "@/shared/utils/plural";
import { pressed as pressFeedback } from "@/theme/motion";
import { iconSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { noteText } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

const THEME_LABELS: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };

const SIZES: [ReadingFontSize, string][] = [
  ["small", "Small"],
  ["medium", "Medium"],
  ["large", "Large"],
];

/** "a", "a and b", "a, b and c". */
const joinAnd = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? "");

/** "2 photos and 1 voice note", naming only the kinds that are missing. */
const missingFiles = ({ missingImages, missingAudio }: { missingImages: number; missingAudio: number }) =>
  joinAnd([
    ...(missingImages ? [plural(missingImages, "photo")] : []),
    ...(missingAudio ? [plural(missingAudio, "voice note")] : []),
  ]);

export default function SettingsScreen() {
  const colors = useColors();
  const { theme, fontSize, setTheme, setFontSize } = useSettingsStore();
  const noteSize = useNoteFontSize();
  const { tags } = useTags();
  const lastBackupAt = useSettingsStore((s) => s.lastBackupAt);
  const [busy, setBusy] = useState<"export" | "import" | null>(null);

  const exportBackup = async () => {
    setBusy("export");
    try {
      const result = await container.backupService.exportBackup();
      if (!result) {
        showDialog("Sharing isn't available", "This device can't share files, so the backup could not be saved.");
      } else if (result.missingImages + result.missingAudio > 0) {
        showDialog("Backup created", `${missingFiles(result)} could not be found and left out.`);
      }
      await useSettingsStore.getState().load();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  };

  const importBackup = async () => {
    setBusy("import");
    try {
      const result = await container.backupService.importBackup();
      if (!result) return;
      // Everything on screen may have changed.
      await Promise.all([
        useBookStore.getState().fetchBooks(),
        useNoteStore.getState().fetchNotes(),
        useTagStore.getState().fetchTags(),
        useSettingsStore.getState().load(),
      ]);
      const { books, notes, note_images, note_audio } = result.added;
      const missing =
        result.missingImages + result.missingAudio > 0 ? ` ${missingFiles(result)} could not be restored.` : "";
      const added = [plural(books, "book"), plural(notes, "note"), plural(note_images, "photo")];
      if (note_audio > 0) added.push(plural(note_audio, "voice note"));
      showDialog(
        "Import complete",
        books + notes + note_images + note_audio === 0
          ? `Everything in this backup is already in AfterWord.${missing}`
          : `Added ${joinAnd(added)}.${missing}`,
      );
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  };

  const confirmImport = () =>
    showDialog("Import a backup?", "Books and notes from the backup are added. Nothing already in AfterWord is changed or deleted.", [
      { text: "Cancel", style: "cancel" },
      { text: "Choose file", onPress: () => void importBackup() },
    ]);

  return (
    <Screen>
      <Header title="Settings" left={<BackButton />} />
    <ScrollView contentContainerStyle={styles.content}>
      <AppText variant="bodySmall" muted>
        Appearance
      </AppText>
      <Card style={styles.card}>
        <AppText>Theme</AppText>
        <View style={styles.chips}>
          {THEMES.map((value) => (
            <Chip
              key={value}
              label={THEME_LABELS[value]}
              selected={theme === value}
              onPress={() => {
                if (value === theme) return;
                haptics.themeChanged();
                setTheme(value).catch(showError);
              }}
            />
          ))}
        </View>
        <AppText>Note text size</AppText>
        <View style={styles.chips}>
          {SIZES.map(([value, label]) => (
            <Chip
              key={value}
              label={label}
              selected={fontSize === value}
              onPress={() => setFontSize(value).catch(showError)}
            />
          ))}
        </View>
        <AppText muted style={noteText(noteSize)}>
          A reader lives a thousand lives before he dies.
        </AppText>
      </Card>

      <AppText variant="bodySmall" muted>
        Organise
      </AppText>
      <Card onPress={() => router.push("/tags")} style={[styles.card, styles.row]}>
        <Hash size={iconSize.md} color={colors.textSecondary} />
        <AppText style={styles.flex}>Tags</AppText>
        <AppText muted>{tags.length}</AppText>
        <ChevronRight size={iconSize.md} color={colors.textTertiary} />
      </Card>

      <AppText variant="bodySmall" muted>
        Backup
      </AppText>
      <Card
        onPress={busy ? undefined : () => void exportBackup()}
        style={[styles.row, styles.backupRow]}
        accessibilityLabel="Export backup"
      >
        <Upload size={iconSize.md} color={colors.textSecondary} />
        <View style={styles.flex}>
          <AppText>Export backup</AppText>
          <AppText variant="bodySmall" muted>
            {lastBackupAt ? `Last backup: ${ago(new Date(lastBackupAt))}` : "Never backed up"}
          </AppText>
        </View>
        {busy === "export" && <ActivityIndicator color={colors.textSecondary} />}
      </Card>
      <Card
        onPress={busy ? undefined : confirmImport}
        style={[styles.card, styles.row]}
        accessibilityLabel="Import backup"
      >
        <Download size={iconSize.md} color={colors.textSecondary} />
        <AppText style={styles.flex}>Import backup</AppText>
        {busy === "import" && <ActivityIndicator color={colors.textSecondary} />}
      </Card>

      <AppText variant="bodySmall" muted>
        About
      </AppText>
      <Card style={styles.card}>
        <AppText>AfterWord {Constants.expoConfig?.version}</AppText>
        <AppText variant="bodySmall" muted>
          Keep the thoughts you have while reading. Everything stays on this device.
        </AppText>
      </Card>
    </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: pressFeedback.dim,
  content: { padding: spacing.base, gap: spacing.sm },
  card: { marginBottom: spacing.base },
  row: { flexDirection: "row", alignItems: "center" },
  backupRow: { marginBottom: spacing.sm },
  chips: { flexDirection: "row", gap: spacing.sm },
});
