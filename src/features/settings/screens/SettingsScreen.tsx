import Constants from "expo-constants";
import { router, useFocusEffect } from "expo-router";
import { ChevronRight, Hash } from "lucide-react-native";
import { useCallback } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppText, BackButton, Chip, Header, Screen } from "@/components/ui";
import type { ReadingFontSize, Theme } from "@/domain/settings/setting.types";
import { showError } from "@/features/books/book-ui";
import {
  THEMES,
  useNoteFontSize,
  useSettingsStore,
} from "@/features/settings/stores/settings.store";
import { useTags } from "@/features/tags/hooks/useTags";
import { radius } from "@/theme/radius";
import { iconSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

const THEME_LABELS: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };

const SIZES: [ReadingFontSize, string][] = [
  ["small", "Small"],
  ["medium", "Medium"],
  ["large", "Large"],
];

export default function SettingsScreen() {
  const colors = useColors();
  const { theme, fontSize, setTheme, setFontSize } = useSettingsStore();
  const noteSize = useNoteFontSize();
  const { tags, fetchTags } = useTags();

  useFocusEffect(
    useCallback(() => {
      fetchTags().catch(showError);
    }, [fetchTags]),
  );

  const card = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }];

  return (
    <Screen>
      <Header title="Settings" left={<BackButton />} />
    <ScrollView contentContainerStyle={styles.content}>
      <AppText variant="bodySmall" muted>
        Appearance
      </AppText>
      <View style={card}>
        <AppText>Theme</AppText>
        <View style={styles.chips}>
          {THEMES.map((value) => (
            <Chip
              key={value}
              label={THEME_LABELS[value]}
              selected={theme === value}
              onPress={() => setTheme(value).catch(showError)}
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
        <AppText muted style={{ fontSize: noteSize, lineHeight: noteSize * 1.7 }}>
          A reader lives a thousand lives before he dies.
        </AppText>
      </View>

      <AppText variant="bodySmall" muted>
        Organise
      </AppText>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/tags")}
        style={({ pressed }) => [card, styles.row, pressed && styles.pressed]}
      >
        <Hash size={iconSize.md} color={colors.textSecondary} />
        <AppText style={styles.flex}>Tags</AppText>
        <AppText muted>{tags.length}</AppText>
        <ChevronRight size={iconSize.md} color={colors.textTertiary} />
      </Pressable>

      <AppText variant="bodySmall" muted>
        About
      </AppText>
      <View style={card}>
        <AppText>AfterWord {Constants.expoConfig?.version}</AppText>
        <AppText variant="bodySmall" muted>
          Keep the thoughts you have while reading. Everything stays on this device.
        </AppText>
      </View>
    </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  content: { padding: spacing.base, gap: spacing.sm },
  card: {
    padding: spacing.base,
    gap: spacing.md,
    marginBottom: spacing.base,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  row: { flexDirection: "row", alignItems: "center" },
  chips: { flexDirection: "row", gap: spacing.sm },
});
