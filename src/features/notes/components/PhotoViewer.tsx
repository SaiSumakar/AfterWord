import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { X } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Modal, StyleSheet, View, useWindowDimensions } from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { AppText, IconButton } from "@/components/ui";
import { mediaColors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";

const MAX_ZOOM = 4;
const DOUBLE_TAP_ZOOM = 2.5;

/**
 * One photo: pinch to zoom, drag to look around while zoomed, double-tap to
 * zoom in or back out. `onZoom` reports whether it is zoomed in.
 */
function ZoomablePhoto({
  uri,
  label,
  width,
  height,
  onZoom,
}: {
  uri: string;
  label: string;
  width: number;
  height: number;
  onZoom: (zoomed: boolean) => void;
}) {
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const [zoomed, setZoomed] = useState(false);

  const report = (value: boolean) => {
    setZoomed(value);
    onZoom(value);
  };

  // Keeps the zoomed photo covering the screen: no dragging past its edges.
  const clamp = (value: number, size: number) => {
    "worklet";
    const limit = (size * (scale.value - 1)) / 2;
    return Math.min(Math.max(value, -limit), limit);
  };

  const settle = (target: number) => {
    "worklet";
    scale.value = withTiming(target);
    if (target === 1) {
      x.value = withTiming(0);
      y.value = withTiming(0);
    }
    scheduleOnRN(report, target > 1);
  };

  const pinch = usePinchGesture({
    onUpdate: (event) => {
      "worklet";
      scale.value = Math.min(Math.max(scale.value * event.scaleChange, 0.8), MAX_ZOOM);
    },
    onDeactivate: () => {
      "worklet";
      if (scale.value <= 1) return settle(1);
      settle(scale.value);
      x.value = withTiming(clamp(x.value, width));
      y.value = withTiming(clamp(y.value, height));
    },
  });

  // Only while zoomed, so a sideways swipe still moves to the next photo.
  const pan = usePanGesture({
    enabled: zoomed,
    onUpdate: (event) => {
      "worklet";
      x.value = clamp(x.value + event.changeX, width);
      y.value = clamp(y.value + event.changeY, height);
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onDeactivate: (event) => {
      "worklet";
      if (!event.canceled) settle(scale.value > 1 ? 1 : DOUBLE_TAP_ZOOM);
    },
  });

  const gestures = useSimultaneousGestures(pinch, pan, doubleTap);
  const transform = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gestures}>
      <Animated.View style={[{ width, height }, transform]}>
        <Image
          source={uri}
          contentFit="contain"
          accessibilityLabel={label}
          accessibilityHint="Pinch or double-tap to zoom"
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </GestureDetector>
  );
}

/** Full-screen photos, swiped left and right. Mount it to open it at `start`. */
export function PhotoViewer({
  uris,
  start,
  onClose,
}: {
  uris: string[];
  start: number;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      {/* A Modal is its own window on Android, so gestures need a root inside it. */}
      <GestureHandlerRootView style={styles.root}>
        {/* Photos sit on black in every theme. */}
        <StatusBar style="light" />
        <FlatList
          data={uris}
          keyExtractor={(uri) => uri}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={start}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={({ nativeEvent }) => setIndex(Math.round(nativeEvent.contentOffset.x / width))}
          renderItem={({ item, index: i }) => (
            <ZoomablePhoto
              uri={item}
              label={`Photo ${i + 1} of ${uris.length}`}
              width={width}
              height={height}
              onZoom={setZoomed}
            />
          )}
        />
        {/* Measures this Modal's own window: on Android it is not the app's, so the app's insets can be 0 here. */}
        <SafeAreaView edges={["top", "left", "right"]} style={styles.top}>
          <View style={styles.bar}>
            <IconButton icon={X} label="Close photo" color={mediaColors.foreground} onPress={onClose} />
            {uris.length > 1 && (
              <AppText style={styles.count}>
                {index + 1} / {uris.length}
              </AppText>
            )}
          </View>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: mediaColors.background },
  top: { position: "absolute", top: 0, left: 0, right: 0 },
  bar: {
    paddingLeft: spacing.sm,
    paddingRight: spacing.base,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  count: { color: mediaColors.foreground },
});
