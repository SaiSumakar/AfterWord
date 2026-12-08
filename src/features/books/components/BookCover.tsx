import { Image } from "expo-image";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { AppText } from "@/components/ui";
import { coverUri } from "@/features/books/book-ui";
import { radius } from "@/theme/radius";
import { bookCoverAspectRatio } from "@/theme/sizes";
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
      style={[styles.cover, { width, backgroundColor: colors.primaryLight }, style]}
    >
      {cover ? (
        <Image
          source={coverUri(cover)}
          style={StyleSheet.absoluteFill}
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
    overflow: "hidden",
    justifyContent: "center",
  },
  title: { textAlign: "center", padding: spacing.xs },
});
