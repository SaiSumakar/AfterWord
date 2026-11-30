import { Stack } from "expo-router";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "expo-router/react-navigation";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";

import { initializeApp } from "@/application/initialize-app";
import { darkColors, lightColors } from "@/theme/colors";

void SplashScreen.preventAutoHideAsync().catch((error: unknown) => {
  console.error(
    "Could not keep the splash screen visible during initialization.",
    error,
  );
});

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? darkColors : lightColors;
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [hasAttemptedInitialization, setHasAttemptedInitialization] =
    useState(false);
  const [initializationError, setInitializationError] = useState<Error | null>(
    null,
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function initialize() {
      try {
        await initializeApp();
        if (isMounted) {
          setStatus("ready");
        }
      } catch (error) {
        if (isMounted) {
          setInitializationError(
            error instanceof Error ? error : new Error(String(error)),
          );
          setStatus("error");
        }
      } finally {
        if (isMounted) {
          setHasAttemptedInitialization(true);
        }
      }
    }

    void initialize();
    return () => {
      isMounted = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (status !== "loading") {
      void SplashScreen.hideAsync().catch((error: unknown) => {
        console.error("Could not hide the splash screen.", error);
      });
    }
  }, [status]);

  if (status === "loading" && !hasAttemptedInitialization) {
    return null;
  }

  if (status === "loading") {
    return (
      <View
        style={[
          styles.errorContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>
          Retrying startup...
        </Text>
      </View>
    );
  }

  if (status === "error" && initializationError) {
    return (
      <View
        style={[
          styles.errorContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <Text style={[styles.errorTitle, { color: colors.textPrimary }]}>
          Unable to start AfterWord
        </Text>
        <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>
          {initializationError.message}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setInitializationError(null);
            setStatus("loading");
            setAttempt((previousAttempt) => previousAttempt + 1);
          }}
          style={({ pressed }) => [
            styles.retryButton,
            { backgroundColor: pressed ? colors.primaryHover : colors.primary },
          ]}
        >
          <Text style={[styles.retryButtonText, { color: colors.textInverse }]}>
            Retry
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="books/add"
          options={{
            headerShown: true,
            title: "Add book",
            presentation: "modal",
          }}
        />
        <Stack.Screen
          name="books/[id]"
          options={{ headerShown: true, title: "Book" }}
        />
        <Stack.Screen
          name="notes/create"
          options={{
            headerShown: true,
            title: "New note",
            presentation: "modal",
          }}
        />
        <Stack.Screen
          name="notes/[id]"
          options={{ headerShown: true, title: "Note" }}
        />
        <Stack.Screen
          name="settings"
          options={{ headerShown: true, title: "Settings" }}
        />
      </Stack>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
  },
  retryButton: {
    alignItems: "center",
    borderRadius: 8,
    marginTop: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: "600",
  },
});
