import type { BottomTabBarProps } from "expo-router/js-tabs";
import { House, LibraryBig, NotebookPen, Search } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { TAB_BAR_HEIGHT, tabBarBottom } from "@/components/ui";
import { darkColors, lightColors } from "@/theme/colors";

const BAR_PADDING = 6;
const ICONS = { index: House, library: LibraryBig, notes: NotebookPen, search: Search };

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const colors = useColorScheme() === "dark" ? darkColors : lightColors;

  // The highlight is one view that glides to the focused tab.
  const [barWidth, setBarWidth] = useState(0);
  const tabWidth = Math.max(barWidth - BAR_PADDING * 2, 0) / state.routes.length;
  const position = useSharedValue(state.index);
  useEffect(() => {
    position.set(withSpring(state.index, { duration: 350, dampingRatio: 0.85 }));
  }, [position, state.index]);
  const glide = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value * tabWidth }],
  }));

  return (
    <View
      style={[styles.position, { bottom: tabBarBottom(insets.bottom) }]}
      pointerEvents="box-none"
    >
      <View
        accessibilityRole="tablist"
        onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
        style={[
          styles.bar,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Animated.View
          style={[styles.highlight, { width: tabWidth, backgroundColor: colors.primaryLight }, glide]}
        />
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;

          const onPress = () => {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({ type: "tabLongPress", target: route.key });
          };

          const Icon = ICONS[route.name as keyof typeof ICONS];
          const color = isFocused ? colors.primary : colors.textSecondary;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              accessibilityState={{ selected: isFocused }}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tab}
            >
              {Icon && <Icon size={24} color={color} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  position: {
    position: "absolute",
    left: 20,
    right: 20,
  },
  bar: {
    flexDirection: "row",
    padding: BAR_PADDING,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 28,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  highlight: {
    position: "absolute",
    top: BAR_PADDING,
    bottom: BAR_PADDING,
    left: BAR_PADDING,
    borderRadius: 22,
  },
  tab: {
    flex: 1,
    minHeight: TAB_BAR_HEIGHT - BAR_PADDING * 2,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },
});
