import { Stack } from "expo-router";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "expo-router/react-navigation";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View, useColorScheme } from "react-native";

import { initializeContainer } from "@/di/container";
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
  const [isReady, setIsReady] = useState(false);
  const [initializationError, setInitializationError] = useState<Error | null>(
    null,
  );

  useEffect(() => {
    let isMounted = true;

    const initializeApp = async () => {
      try {
        await initializeContainer();
      } catch (error) {
        if (isMounted) {
          setInitializationError(
            error instanceof Error ? error : new Error(String(error)),
          );
        }
      } finally {
        if (isMounted) {
          setIsReady(true);
          try {
            await SplashScreen.hideAsync();
          } catch (error) {
            console.error("Could not hide the splash screen.", error);
          }
        }
      }
    };

    void initializeApp();
    return () => {
      isMounted = false;
    };
  }, []);

  if (!isReady) {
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
        <Text style={[styles.errorTitle, { color: colors.textPrimary }]}>
          Unable to start AfterWord
        </Text>
        <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>
          {initializationError.message}
        </Text>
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
});
