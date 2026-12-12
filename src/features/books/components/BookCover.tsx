import { Image } from "expo-image";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { AppText } from "@/components/ui";
import { coverUri } from "@/features/books/book-ui";
import { radius } from "@/theme/radius";
import { shadows } from "@/theme/shadows";
import { bookCoverAspectRatio, borderWidth } from "@/theme/sizes";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

export function BookCover({
  title,
  cover,
  width,
  style,
}: {
  title: string;
  cover: string | null;
  width: number | `${number}%`;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  return (
    <View
      style={[styles.cover, shadows.cover, { width, backgroundColor: colors.primaryLight, borderColor: colors.border }, style]}
    >
      {cover ? (
        <Image
          source={coverUri(cover)}
          // Rounded here, not clipped by the frame, so the frame's shadow still shows on iOS.
          style={[StyleSheet.absoluteFill, styles.image]}
          contentFit="cover"
          transition={200}
          accessibilityLabel={`Cover of ${title}`}
        />
      ) : (
        <AppText variant="caption" numberOfLines={4} style={styles.title}>
          {title}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    aspectRatio: bookCoverAspectRatio,
    borderRadius: radius.sm,
    borderWidth: borderWidth.hairline,
    justifyContent: "center",
  },
  image: { borderRadius: radius.sm },
  title: { textAlign: "center", padding: spacing.xs },
});
