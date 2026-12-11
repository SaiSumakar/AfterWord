import { Check, Square, SquareCheck, X, type LucideIcon } from "lucide-react-native";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
  type TextInputProps,
} from "react-native";
import {
  KeyboardController,
  useKeyboardState,
  useReanimatedKeyboardAnimation,
} from "react-native-keyboard-controller";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
  type EdgeInsets,
} from "react-native-safe-area-context";
import { create } from "zustand";

import { duration, pressed as pressFeedback } from "@/theme/motion";
import { radius } from "@/theme/radius";
import { iconSize, inputSize, rowHeight, sheet } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { textStyles } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

import { AppText, IconButton } from "./ui";

export type SheetRef = {
  present: () => void;
  /** `then` runs once the sheet has fully gone: open pickers, screens or alerts there. */
  dismiss: (then?: () => void) => void;
};

const OPEN_MS = duration.sheetOpen;
const CLOSE_MS = duration.sheetClose;

const useOpenSheets = create(() => ({ count: 0 }));

/** Screens use this to stay still while a sheet is handling the keyboard. */
export const useSheetOpen = () => useOpenSheets((state) => state.count > 0);

/**
 * Waits for the keyboard to finish closing before presenting, so the sheet
 * opens at the bottom instead of being lifted and then dropping.
 */
export function openSheet(ref: RefObject<SheetRef | null>) {
  void KeyboardController.dismiss().then(() => ref.current?.present());
}

/** Reports the insets of the window it is rendered in. */
function ReportInsets({ onInsets }: { onInsets: (insets: EdgeInsets) => void }) {
  const { top, bottom, left, right } = useSafeAreaInsets();
  useEffect(() => onInsets({ top, bottom, left, right }), [top, bottom, left, right, onInsets]);
  return null;
}

export function Sheet({
  ref,
  title,
  children,
  onDismiss,
  heightFraction,
  pinned,
  closeButton,
}: {
  ref: Ref<SheetRef>;
  title: string;
  children: ReactNode;
  /** Fixes the sheet at this share of the screen height (0 to 1) instead of fitting its content. */
  heightFraction?: number;
  /** Stays put above the scrolling content, e.g. a search field. */
  pinned?: ReactNode;
  /** Reset unsaved input here. */
  onDismiss?: () => void;
  /** Shows a close (✕) button beside the title. */
  closeButton?: boolean;
}) {
  const colors = useColors();
  // A Modal is its own window on Android, so its insets are measured inside it.
  // The app's are only a first guess until then.
  const appInsets = useSafeAreaInsets();
  const [modalInsets, setModalInsets] = useState<EdgeInsets | null>(null);
  const insets = modalInsets ?? appInsets;
  // Only used to cap very tall sheets; movement follows `keyboard` frame by frame.
  const keyboardHeight = useKeyboardState((state) => (state.isVisible ? state.height : 0));
  const keyboard = useReanimatedKeyboardAnimation(); // height is negative when open
  const [open, setOpen] = useState(false);
  const window = useWindowDimensions();

  // One value drives both: 0 is hidden, 1 is fully open.
  const progress = useSharedValue(0);
  const height = useSharedValue(window.height);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.value }));
  // A transform only, so nothing is laid out again while things move. The panel's
  // bottom safe-area padding is allowed to slide behind the keyboard.
  const slide = useAnimatedStyle(() => ({
    transform: [
      {
        translateY:
          (1 - progress.value) * height.value +
          Math.min(keyboard.height.value + insets.bottom, 0),
      },
    ],
  }));

  const show = () => progress.set(withTiming(1, { duration: OPEN_MS, easing: Easing.out(Easing.cubic) }));

  const present = () => {
    clearTimeout(closing.current);
    closing.current = undefined;
    // A new sheet starts moving once it has been measured; a closing one turns back now.
    if (open) show();
    else {
      progress.set(0);
      setOpen(true);
    }
  };

  const dismiss = (then?: () => void) => {
    if (!open) return then?.();
    if (closing.current) return;
    Keyboard.dismiss();
    progress.set(withTiming(0, { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) }));
    closing.current = setTimeout(() => {
      closing.current = undefined;
      setOpen(false);
      onDismiss?.();
      // iOS needs a moment to remove the Modal before anything else can be presented.
      if (then) setTimeout(then, Platform.OS === "ios" ? 100 : 0);
    }, CLOSE_MS);
  };
  const close = () => dismiss();

  useImperativeHandle(ref, () => ({ present, dismiss }));
  useEffect(() => () => clearTimeout(closing.current), []);

  useEffect(() => {
    if (!open) return;
    useOpenSheets.setState((s) => ({ count: s.count + 1 }));
    return () => useOpenSheets.setState((s) => ({ count: s.count - 1 }));
  }, [open]);

  // Drag the handle or title: the sheet follows, then closes or springs back.
  const start = useSharedValue({ y: 0, time: 0 });
  const springBack = () => progress.set(withSpring(1, { overshootClamping: true }));

  const onDragEnd = ({ nativeEvent }: GestureResponderEvent) => {
    const distance = nativeEvent.pageY - start.get().y;
    const speed = distance / Math.max(nativeEvent.timestamp - start.get().time, 1);
    if (distance > height.get() / 3 || (distance > 20 && speed > 0.5)) close();
    else springBack();
  };

  return (
    <Modal
      visible={open}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      <SafeAreaProvider>
        <ReportInsets onInsets={setModalInsets} />
        <View style={styles.root}>
          <Animated.View
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, backdrop]}
          />
          <Pressable accessibilityLabel="Close" style={styles.flex} onPress={close} />
          <Animated.View
            onLayout={(event) => {
              height.set(event.nativeEvent.layout.height);
              if (!closing.current) show();
            }}
            style={[
              styles.panel,
              {
                backgroundColor: colors.surface,
                maxHeight: window.height - insets.top - keyboardHeight,
              },
              heightFraction ? { height: Math.round(window.height * heightFraction) } : null,
              slide,
            ]}
          >
            {/* Continues the sheet downwards, so no gap can show above the keyboard. */}
            <View style={[styles.skirt, { backgroundColor: colors.surface }]} />
            <View
              style={styles.header}
              onStartShouldSetResponder={() => true}
              onResponderGrant={({ nativeEvent }) =>
                start.set({ y: nativeEvent.pageY, time: nativeEvent.timestamp })
              }
              onResponderMove={({ nativeEvent }) =>
                progress.set(1 - Math.max(nativeEvent.pageY - start.get().y, 0) / height.get())
              }
              onResponderRelease={onDragEnd}
              onResponderTerminate={springBack}
            >
              <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
              <View style={styles.titleRow}>
                <AppText variant="sectionTitle" style={styles.flex}>
                  {title}
                </AppText>
                {closeButton && <IconButton icon={X} label="Close" onPress={close} />}
              </View>
            </View>
            {pinned && <View style={styles.pinned}>{pinned}</View>}
            <ScrollView
              style={styles.scroll}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.base }]}
            >
              {children}
            </ScrollView>
          </Animated.View>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
}

export function SheetRow({
  label,
  icon: Icon,
  selected,
  checkbox,
  destructive,
  onPress,
}: {
  label: string;
  icon?: LucideIcon;
  selected?: boolean;
  /** Shows a checkbox on the left instead of a tick on the right, for multiple choices. */
  checkbox?: boolean;
  destructive?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityState={{ selected }}
      accessibilityRole={checkbox ? "checkbox" : "button"}
      onPress={() => {
        Keyboard.dismiss();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && pressFeedback.dim]}
    >
      {checkbox &&
        (selected ? (
          <SquareCheck size={iconSize.md} color={colors.primary} />
        ) : (
          <Square size={iconSize.md} color={colors.textSecondary} />
        ))}
      {Icon && <Icon size={iconSize.md} color={destructive ? colors.error : colors.textSecondary} />}
      <View style={styles.flex}>
        <AppText numberOfLines={1} style={destructive && { color: colors.error }}>
          {label}
        </AppText>
      </View>
      {selected && !checkbox && <Check size={iconSize.md} color={colors.primary} />}
    </Pressable>
  );
}

export function SheetInput({ autoFocus, style, ...props }: TextInputProps) {
  const colors = useColors();
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  // The built-in autoFocus often fails to raise the keyboard inside a Modal.
  useEffect(() => {
    if (!autoFocus) return;
    const timer = setTimeout(() => input.current?.focus(), 100); // rises with the sheet
    return () => clearTimeout(timer);
  }, [autoFocus]);

  return (
    <TextInput
      ref={input}
      placeholderTextColor={colors.textTertiary}
      style={[
        styles.input,
        { color: colors.textPrimary, backgroundColor: colors.surfaceSecondary },
        style,
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, justifyContent: "flex-end" },
  panel: {
    borderTopLeftRadius: radius["2xl"],
    borderTopRightRadius: radius["2xl"],
  },
  skirt: { position: "absolute", top: "100%", left: 0, right: 0, height: sheet.skirtHeight },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.md },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  handle: { alignSelf: "center", width: sheet.handleWidth, height: sheet.handleHeight, borderRadius: radius.full },
  scroll: { flexGrow: 0, flexShrink: 1 },
  pinned: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  content: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: rowHeight.md },
  input: {
    minHeight: inputSize.md,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    ...textStyles.input,
  },
});
