import type { BottomTabBarProps } from "expo-router/js-tabs";
import { House, LibraryBig, NotebookPen, Search } from "lucide-react-native";
import {
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";

import { darkColors, lightColors } from "@/theme/colors";

const ICONS = { index: House, library: LibraryBig, notes: NotebookPen, search: Search };

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const colors = useColorScheme() === "dark" ? darkColors : lightColors;

  return (
    <View
      style={[styles.position, { bottom: Math.max(insets.bottom, 12) }]}
      pointerEvents="box-none"
    >
      <View
        accessibilityRole="tablist"
        style={[
          styles.bar,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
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
              style={[
                styles.tab,
                isFocused && { backgroundColor: colors.primaryLight },
              ]}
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
    padding: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 28,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },
});
