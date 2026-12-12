import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowLeft, ChevronDown, Search, Settings, X, type LucideIcon } from "lucide-react-native";
import type { ComponentRef, ReactNode, Ref } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
  useColorScheme,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { pressed as pressFeedback } from "@/theme/motion";
import { radius } from "@/theme/radius";
import { shadows } from "@/theme/shadows";
import {
  borderWidth,
  buttonSize,
  card,
  dotSize,
  headerHeight,
  iconSize,
  inputSize,
  logoSize,
  tabBar,
} from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { textStyles } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

/** Gap between the floating tab bar and the bottom of the screen. */
export const tabBarBottom = (insetBottom: number) => Math.max(insetBottom, tabBar.minBottom);

/** Distance from the screen bottom to just above the floating tab bar. */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return tabBarBottom(insets.bottom) + tabBar.height + spacing.base;
}

/** Bottom padding for a tab screen's scroll content, clear of the tab bar and the FAB. */
export function useFabSpace() {
  return useTabBarSpace() + buttonSize.fab + spacing.base;
}

export function Screen({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[styles.flex, { backgroundColor: colors.background }]}
    >
      {children}
    </SafeAreaView>
  );
}

export function AppText({
  variant = "body",
  muted,
  style,
  ...props
}: TextProps & { variant?: keyof typeof textStyles; muted?: boolean }) {
  const colors = useColors();
  return (
    <Text
      style={[
        textStyles[variant],
        { color: muted ? colors.textSecondary : colors.textPrimary },
        style,
      ]}
      {...props}
    />
  );
}

/**
 * A content card: surface, hairline border, rounded corners. With `onPress` it
 * is a button that shrinks slightly while pressed.
 */
export function Card({
  children,
  compact,
  onPress,
  style,
  accessibilityLabel,
  accessibilityHint,
}: {
  children: ReactNode;
  /** Tighter padding, for cards in a grid or list. */
  compact?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}) {
  const colors = useColors();
  const base = [
    styles.card,
    compact && styles.cardCompact,
    { backgroundColor: colors.surface, borderColor: colors.border },
    style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [base, pressed && pressFeedback.shrink]}
    >
      {children}
    </Pressable>
  );
}

export function Header({
  title,
  left,
  right,
}: {
  title?: string;
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      {left}
      <AppText variant="screenTitle" numberOfLines={1} style={styles.flex}>
        {title}
      </AppText>
      {right}
    </View>
  );
}

export function IconButton({
  icon: Icon,
  label,
  onPress,
  color,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  color?: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <Icon size={iconSize.lg} color={color ?? colors.textPrimary} />
    </Pressable>
  );
}

export function BackButton() {
  return <IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} />;
}

export function SettingsButton() {
  return <IconButton icon={Settings} label="Settings" onPress={() => router.push("/settings")} />;
}

export function Button({
  title,
  label,
  onPress,
  icon: Icon,
  secondary,
  destructive,
  disabled,
  style,
}: {
  /** Leave out for an icon-only button, and give `label` instead. */
  title?: string;
  label?: string;
  onPress: () => void;
  icon?: LucideIcon;
  secondary?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const color = destructive ? colors.error : secondary ? colors.primary : colors.textInverse;
  const background = destructive ? colors.errorBackground : secondary ? colors.primaryLight : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background },
        (pressed || disabled) && styles.pressed,
        style,
      ]}
    >
      {Icon && <Icon size={iconSize.md} color={color} />}
      {title && <Text style={[textStyles.button, { color }]}>{title}</Text>}
    </Pressable>
  );
}

export function Fab({
  icon: Icon,
  label,
  onPress,
  bottom,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  /** Defaults to just above the tab bar. */
  bottom?: number;
}) {
  const colors = useColors();
  const tabBarSpace = useTabBarSpace();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        shadows.raised,
        { bottom: bottom ?? tabBarSpace, backgroundColor: colors.primary },
        pressed && styles.pressed,
      ]}
    >
      <Icon size={iconSize.xl} color={colors.textInverse} />
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  color,
  icon: Icon,
  dropdown,
  removable,
  grow,
  accessibilityHint,
}: {
  label: string;
  accessibilityHint?: string;
  selected?: boolean;
  onPress?: () => void;
  color?: string | null;
  icon?: LucideIcon;
  /** Shows a chevron: the chip opens a list of choices. */
  dropdown?: boolean;
  /** Shows an ✕: tapping the chip removes it. */
  removable?: boolean;
  /** Takes a share of the free width in a row, sized by its label, instead of hugging it. */
  grow?: boolean;
}) {
  const colors = useColors();
  const tint = selected ? colors.primaryText : colors.textSecondary;
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityState={{ selected }}
      accessibilityHint={
        accessibilityHint ?? (dropdown ? "Opens a list of choices" : removable ? "Removes this filter" : undefined)
      }
      disabled={!onPress}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        grow && styles.chipGrow,
        {
          backgroundColor: selected ? colors.primaryLight : colors.surfaceSecondary,
        },
        pressed && styles.pressed,
      ]}
    >
      {color && <View style={[styles.dot, { backgroundColor: color }]} />}
      {Icon && <Icon size={iconSize.xs} color={tint} />}
      <AppText variant="bodySmall" numberOfLines={1} style={[styles.chipText, { color: tint }]}>
        {label}
      </AppText>
      {dropdown && <ChevronDown size={iconSize.xs} color={tint} />}
      {removable && <X size={iconSize.xs} color={tint} />}
    </Pressable>
  );
}

export function Input({
  style,
  ...props
}: TextInputProps & { ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const colors = useColors();
  return (
    <TextInput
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

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  style,
  onSubmitEditing,
  autoFocus,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  style?: StyleProp<ViewStyle>;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={[styles.search, { backgroundColor: colors.surfaceSecondary }, style]}>
      <Search size={iconSize.md} color={colors.textTertiary} />
      <Input
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        onSubmitEditing={onSubmitEditing}
        autoFocus={autoFocus}
        style={styles.searchInput}
      />
      {value !== "" && (
        <IconButton
          icon={X}
          label="Clear search"
          color={colors.textTertiary}
          onPress={() => onChangeText("")}
        />
      )}
    </View>
  );
}

const LOGO = {
  light: require("../../assets/images/AfterWordSplashIcon.png"),
  // Its solid background is the dark theme's background colour.
  dark: require("../../assets/images/AfterWordDarkSplashIcon.png"),
};

export function EmptyState({
  title,
  message,
  logo,
  children,
}: {
  title: string;
  message?: string;
  /** Show the AfterWord book above the title, for first-run states. */
  logo?: boolean;
  children?: ReactNode;
}) {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return (
    <View style={styles.empty}>
      {/* The artwork fills the middle half of the image, so it is drawn at twice the book's size. */}
      {logo && <Image source={LOGO[scheme]} style={styles.logo} accessible={false} />}
      <AppText variant="sectionTitle" style={styles.center}>
        {title}
      </AppText>
      {message && (
        <AppText variant="bodySmall" muted style={styles.center}>
          {message}
        </AppText>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: "center" },
  pressed: pressFeedback.dim,
  card: {
    padding: card.padding,
    gap: spacing.md,
    borderRadius: card.radius,
    borderWidth: borderWidth.hairline,
  },
  cardCompact: { padding: card.paddingCompact, gap: spacing.sm },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    minHeight: headerHeight,
  },
  iconButton: {
    minWidth: buttonSize.md,
    minHeight: buttonSize.md,
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: buttonSize.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
  },
  fab: {
    position: "absolute",
    right: spacing.lg,
    width: buttonSize.fab,
    height: buttonSize.fab,
    borderRadius: card.radius,
    alignItems: "center",
    justifyContent: "center",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  chipGrow: { flexGrow: 1, flexShrink: 1, justifyContent: "center", minWidth: 0 },
  dot: { width: dotSize.sm, height: dotSize.sm, borderRadius: radius.full },
  chipText: { flexShrink: 1 },
  logo: { width: logoSize, height: logoSize, marginVertical: -spacing["2xl"] },
  input: {
    minHeight: inputSize.md,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    ...textStyles.input,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginHorizontal: spacing.base,
    paddingLeft: spacing.md,
    borderRadius: radius.full,
    minHeight: inputSize.md,
  },
  searchInput: { flex: 1, paddingHorizontal: 0, backgroundColor: "transparent" },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing["2xl"],
    marginTop: spacing["3xl"],
  },
});
