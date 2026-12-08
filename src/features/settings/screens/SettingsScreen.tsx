import Constants from "expo-constants";
import { router } from "expo-router";
import { ChevronRight, Hash } from "lucide-react-native";
import { ScrollView, StyleSheet, View } from "react-native";

import { AppText, BackButton, Card, Chip, Header, Screen } from "@/components/ui";
import type { ReadingFontSize, Theme } from "@/domain/settings/setting.types";
import { showError } from "@/features/books/book-ui";
import { haptics } from "@/features/settings/haptics";
import {
  THEMES,
  useNoteFontSize,
  useSettingsStore,
} from "@/features/settings/stores/settings.store";
import { useTags } from "@/features/tags/hooks/useTags";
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

export default function SettingsScreen() {
  const colors = useColors();
  const { theme, fontSize, setTheme, setFontSize } = useSettingsStore();
  const noteSize = useNoteFontSize();
  const { tags } = useTags();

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
  chips: { flexDirection: "row", gap: spacing.sm },
});
