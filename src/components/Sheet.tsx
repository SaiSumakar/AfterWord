import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { Check, type LucideIcon } from "lucide-react-native";
import type { ComponentProps, ReactNode, Ref } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { radius } from "@/theme/radius";
import { iconSize, inputSize } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { fontFamily } from "@/theme/typography";
import { useColors } from "@/theme/useColors";

import { AppText } from "./ui";

export type SheetRef = BottomSheetModal;

const backdrop = (props: BottomSheetBackdropProps) => (
  <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
);

export function Sheet({
  ref,
  title,
  children,
}: {
  ref: Ref<SheetRef>;
  title: string;
  children: ReactNode;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <BottomSheetModal
      ref={ref}
      backdropComponent={backdrop}
      backgroundStyle={{ backgroundColor: colors.surface }}
      handleIndicatorStyle={{ backgroundColor: colors.borderStrong }}
      keyboardBlurBehavior="restore"
    >
      <BottomSheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
        <AppText variant="sectionTitle">{title}</AppText>
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

export function SheetRow({
  label,
  icon: Icon,
  selected,
  onPress,
}: {
  label: string;
  icon?: LucideIcon;
  selected?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      {Icon && <Icon size={iconSize.md} color={colors.textSecondary} />}
      <View style={styles.flex}>
        <AppText numberOfLines={1}>{label}</AppText>
      </View>
      {selected && <Check size={iconSize.md} color={colors.primary} />}
    </Pressable>
  );
}

/** Text input that keeps the sheet above the keyboard. */
export function SheetInput(props: ComponentProps<typeof BottomSheetTextInput>) {
  const colors = useColors();
  return (
    <BottomSheetTextInput
      placeholderTextColor={colors.textTertiary}
      style={[
        styles.input,
        { color: colors.textPrimary, backgroundColor: colors.surfaceSecondary },
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 48,
  },
  input: {
    minHeight: inputSize.md,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontFamily: fontFamily.app.regular,
    fontSize: 16,
  },
});
