import { router } from "expo-router";
import { ArrowLeft, Search, Settings, X, type LucideIcon } from "lucide-react-native";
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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { radius } from "@/theme/radius";
import { buttonSize, iconSize, inputSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { fontFamily, textStyles } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

/** Space to leave under tab screens so the floating tab bar covers nothing. */
export const TAB_BAR_SPACE = 100;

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
  onPress,
  icon: Icon,
  secondary,
  destructive,
  disabled,
  style,
}: {
  title: string;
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
      <Text style={[styles.buttonText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function Fab({
  icon: Icon,
  label,
  onPress,
  bottom = TAB_BAR_SPACE,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  bottom?: number;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        { bottom, backgroundColor: colors.primary },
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
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  color?: string | null;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityState={{ selected }}
      disabled={!onPress}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primaryLight : colors.surfaceSecondary,
        },
        pressed && styles.pressed,
      ]}
    >
      {color && <View style={[styles.dot, { backgroundColor: color }]} />}
      <AppText
        variant="bodySmall"
        style={selected && { color: colors.primary }}
        muted={!selected}
      >
        {label}
      </AppText>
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
  inputRef,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const colors = useColors();
  return (
    <View style={[styles.search, { backgroundColor: colors.surfaceSecondary }]}>
      <Search size={iconSize.md} color={colors.textTertiary} />
      <Input
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        ref={inputRef}
        returnKeyType="search"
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

export function EmptyState({
  title,
  message,
  children,
}: {
  title: string;
  message?: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <AppText variant="sectionTitle" style={styles.center}>
        {title}
      </AppText>
      {message && (
        <AppText muted style={styles.center}>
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
  pressed: { opacity: 0.6 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    minHeight: 56,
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
  buttonText: { fontFamily: fontFamily.app.semibold, fontSize: 15 },
  fab: {
    position: "absolute",
    right: spacing.lg,
    width: 60,
    height: 60,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  input: {
    minHeight: inputSize.md,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontFamily: fontFamily.app.regular,
    fontSize: 16,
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
