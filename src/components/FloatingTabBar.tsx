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

import { tabBarBottom } from "@/components/ui";
import { haptics } from "@/features/settings/haptics";
import { darkColors, lightColors } from "@/theme/colors";
import { duration, tabGlideDamping } from "@/theme/motion";
import { shadows } from "@/theme/shadows";
import { borderWidth, iconSize, tabBar, tabBarInnerRadius } from "@/theme/sizes";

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
  const tabWidth = Math.max(barWidth - tabBar.padding * 2, 0) / state.routes.length;
  const position = useSharedValue(state.index);
  useEffect(() => {
    position.set(withSpring(state.index, { duration: duration.tabGlide, dampingRatio: tabGlideDamping }));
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
          shadows.floating,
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
              haptics.tabSwitched();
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
              {Icon && <Icon size={iconSize.lg} color={color} />}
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
    left: tabBar.inset,
    right: tabBar.inset,
  },
  bar: {
    flexDirection: "row",
    padding: tabBar.padding,
    borderWidth: borderWidth.hairline,
    borderRadius: tabBar.radius,
  },
  highlight: {
    position: "absolute",
    top: tabBar.padding,
    bottom: tabBar.padding,
    left: tabBar.padding,
    borderRadius: tabBarInnerRadius,
  },
  tab: {
    flex: 1,
    minHeight: tabBar.height - tabBar.padding * 2,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: tabBarInnerRadius,
  },
});
