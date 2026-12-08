import { useEffect, useState } from "react";
import { Keyboard, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { create } from "zustand";

import { radius } from "@/theme/radius";
import { dialogMaxWidth } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

import { useSheetOpen } from "./Sheet";
import { AppText, Button } from "./ui";

type DialogButton = { text: string; style?: "cancel" | "destructive"; onPress?: () => void };
type Dialog = { title: string; message?: string; buttons: DialogButton[] };

const useDialogs = create(() => ({ queue: [] as Dialog[] }));

/** The app's own `Alert.alert`. Dialogs raised together are shown one after another. */
export function showDialog(title: string, message?: string, buttons: DialogButton[] = [{ text: "OK" }]) {
  Keyboard.dismiss();
  useDialogs.setState(({ queue }) => ({ queue: [...queue, { title, message, buttons }] }));
}

// iOS cannot present anything until a fading Modal has gone.
const CLOSE_MS = Platform.OS === "ios" ? 350 : 150;

/** Mounted once, at the root. */
export function DialogHost() {
  const colors = useColors();
  const dialog = useDialogs((state) => state.queue[0]);
  const [closing, setClosing] = useState(false);

  // A sheet is itself a Modal, so a dialog waits until it has closed.
  const sheetOpen = useSheetOpen();
  const [clear, setClear] = useState(false);
  useEffect(() => {
    if (sheetOpen) return;
    const timer = setTimeout(() => setClear(true), 100);
    return () => {
      clearTimeout(timer);
      setClear(false);
    };
  }, [sheetOpen]);

  const press = (button: DialogButton) => {
    if (closing) return;
    setClosing(true);
    setTimeout(() => {
      useDialogs.setState(({ queue }) => ({ queue: queue.slice(1) }));
      setClosing(false);
      button.onPress?.();
    }, CLOSE_MS);
  };

  // Back and outside taps cancel; they never pick between real choices.
  const dismiss = () => {
    const buttons = dialog?.buttons ?? [];
    const safe = buttons.find((b) => b.style === "cancel") ?? (buttons.length === 1 ? buttons[0] : undefined);
    if (safe) press(safe.style === "cancel" ? { text: safe.text } : safe);
  };

  return (
    <Modal
      visible={!!dialog && !closing && clear}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={dismiss}
    >
      <View style={[styles.root, { backgroundColor: colors.overlay }]}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={dismiss} />
        {dialog && (
          <View accessibilityViewIsModal style={[styles.card, { backgroundColor: colors.surface }]}>
            <AppText variant="sectionTitle" accessibilityRole="header">
              {dialog.title}
            </AppText>
            {!!dialog.message && <AppText muted>{dialog.message}</AppText>}
            <View style={styles.buttons}>
              {/* The way out sits at the bottom. */}
              {[...dialog.buttons]
                .sort((a, b) => Number(a.style === "cancel") - Number(b.style === "cancel"))
                .map((button) => (
                  <Button
                    key={button.text}
                    title={button.text}
                    secondary={button.style === "cancel"}
                    destructive={button.style === "destructive"}
                    onPress={() => press(button)}
                  />
                ))}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing["2xl"] },
  card: { width: "100%", maxWidth: dialogMaxWidth, gap: spacing.md, padding: spacing.lg, borderRadius: radius["2xl"] },
  buttons: { gap: spacing.sm, marginTop: spacing.sm },
});
