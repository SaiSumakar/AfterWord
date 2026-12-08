import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

const { AndroidHaptics, ImpactFeedbackStyle, NotificationFeedbackType } = Haptics;

/**
 * The few feels the app uses, kept subtle. Both platforms use the system haptics
 * engine, so they stay silent when the phone's own haptics setting is off.
 */
const feels = {
  /** A real accomplishment: a book added or finished, a barcode read. */
  success: {
    ios: () => Haptics.notificationAsync(NotificationFeedbackType.Success),
    android: AndroidHaptics.Confirm,
  },
  /** A quiet confirmation, such as a note saved. */
  successLight: {
    ios: () => Haptics.impactAsync(ImpactFeedbackStyle.Light),
    android: AndroidHaptics.Context_Click,
  },
  /** Something was deleted. */
  warning: {
    ios: () => Haptics.notificationAsync(NotificationFeedbackType.Warning),
    android: AndroidHaptics.Reject,
  },
  /** A small change, such as a new reading page or status. */
  tick: {
    ios: () => Haptics.impactAsync(ImpactFeedbackStyle.Soft),
    android: AndroidHaptics.Segment_Tick,
  },
  /** The lightest touch: tabs, tags, theme. */
  selection: {
    ios: () => Haptics.selectionAsync(),
    android: AndroidHaptics.Clock_Tick,
  },
};

function play(feel: keyof typeof feels) {
  const { ios, android } = feels[feel];
  const run =
    Platform.OS === "android" ? Haptics.performAndroidHapticsAsync(android) : Platform.OS === "ios" ? ios() : undefined;
  // Haptics are a nicety: a device without them must not surface an error.
  run?.catch(() => {});
}

/** Haptic feedback, named by what happened. Follows the phone's haptics setting. */
export const haptics = {
  bookAdded: () => play("success"),
  bookFinished: () => play("success"),
  isbnScanned: () => play("success"),
  noteSaved: () => play("successLight"),
  deleted: () => play("warning"),
  progressChanged: () => play("tick"),
  tagToggled: () => play("selection"),
  tabSwitched: () => play("selection"),
  themeChanged: () => play("selection"),
};
