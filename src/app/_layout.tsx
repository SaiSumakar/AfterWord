import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  useFonts,
} from "@expo-google-fonts/manrope";
import { Lora_400Regular } from "@expo-google-fonts/lora";
import { Stack } from "expo-router";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "expo-router/react-navigation";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View, useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { DialogHost } from "@/components/Dialog";
import { SummarySheetHost } from "@/features/books/components/SummarySheet";
import { VoiceRecorderHost } from "@/features/notes/voice/VoiceRecorder";
import { initializeContainer } from "@/di/container";
import { useBookStore } from "@/features/books/stores/book.store";
import { useNoteStore } from "@/features/notes/stores/note.store";
import { useTagStore } from "@/features/tags/stores/tag.store";
import { useSettingsStore } from "@/features/settings/stores/settings.store";
import { darkColors, lightColors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { textStyles } from "@/theme/typography";

void SplashScreen.preventAutoHideAsync().catch((error: unknown) => {
  console.error(
    "Could not keep the splash screen visible during initialization.",
    error,
  );
});
// Fade into the first screen; `fade` is iOS-only, Android always fades.
SplashScreen.setOptions({ duration: 300, fade: true });

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? darkColors : lightColors;
  const [isReady, setIsReady] = useState(false);
  const [initializationError, setInitializationError] = useState<Error | null>(
    null,
  );

  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Lora_400Regular,
  });

  // The native window is white by default and shows during back gestures.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch((error: unknown) => {
      console.warn("Could not set the window background.", error);
    });
  }, [colors.background]);

  useEffect(() => {
    let isMounted = true;

    const initializeApp = async () => {
      try {
        await initializeContainer();
        // Before the first render, so the saved theme does not flash in late.
        await useSettingsStore
          .getState()
          .load()
          .catch((error: unknown) => console.warn("Using default settings.", error));
        // Loaded once; the stores keep themselves current after this.
        await Promise.all([
          useBookStore.getState().fetchBooks(),
          useNoteStore.getState().fetchNotes(),
          useTagStore.getState().fetchTags(),
        ]);
      } catch (error) {
        if (isMounted) {
          setInitializationError(
            error instanceof Error ? error : new Error(String(error)),
          );
        }
      } finally {
        if (isMounted) {
          setIsReady(true);
        }
      }
    };

    void initializeApp();
    return () => {
      isMounted = false;
    };
  }, []);

  // A font that fails to load falls back to the system font.
  const canRender = isReady && (fontsLoaded || fontError !== null);

  useEffect(() => {
    if (!canRender) return;
    SplashScreen.hideAsync().catch((error: unknown) => {
      console.error("Could not hide the splash screen.", error);
    });
  }, [canRender]);

  if (!canRender) {
    return null;
  }

  if (initializationError) {
    return (
      <View
        style={[
          styles.errorContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <StatusBar style="auto" />
        <Text style={[styles.errorTitle, { color: colors.textPrimary }]}>
          Unable to start AfterWord
        </Text>
        <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>
          {initializationError.message}
        </Text>
      </View>
    );
  }

  const base = colorScheme === "dark" ? DarkTheme : DefaultTheme;

  return (
    <GestureHandlerRootView style={styles.root}>
    <KeyboardProvider>
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.background,
          text: colors.textPrimary,
          border: colors.border,
        },
      }}
    >
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade",
          animationDuration: 200,
          // Without this the window colour shows through during a transition.
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="books/add" />
        <Stack.Screen name="books/[id]" />
        <Stack.Screen name="books/scan" />
        <Stack.Screen name="books/search" />
        <Stack.Screen name="books/shelf" />
        <Stack.Screen name="notes/create" />
        <Stack.Screen name="notes/[id]" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="tags" />
      </Stack>
      <SummarySheetHost />
      <VoiceRecorderHost />
      <DialogHost />
      {/* "auto" follows the in-app theme too: it overrides the colour scheme. */}
      <StatusBar style="auto" />
    </ThemeProvider>
    </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  // System font weights: this screen shows when start-up, fonts included, may have failed.
  errorTitle: {
    fontSize: textStyles.sectionTitle.fontSize,
    fontWeight: "600",
    marginBottom: spacing.sm,
  },
  errorMessage: {
    fontSize: textStyles.bodySmall.fontSize,
  },
});
