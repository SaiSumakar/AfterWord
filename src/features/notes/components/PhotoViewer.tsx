import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { X } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Modal, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText, IconButton } from "@/components/ui";
import { mediaColors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";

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
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(start);

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        {/* Photos sit on black in every theme. */}
        <StatusBar style="light" />
        <FlatList
          data={uris}
          keyExtractor={(uri) => uri}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={start}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={({ nativeEvent }) => setIndex(Math.round(nativeEvent.contentOffset.x / width))}
          renderItem={({ item, index: i }) => (
            <Image
              source={item}
              contentFit="contain"
              accessibilityLabel={`Photo ${i + 1} of ${uris.length}`}
              style={{ width, height: "100%" }}
            />
          )}
        />
        <View style={[styles.bar, { top: insets.top }]}>
          <IconButton icon={X} label="Close photo" color={mediaColors.foreground} onPress={onClose} />
          {uris.length > 1 && (
            <AppText style={styles.count}>
              {index + 1} / {uris.length}
            </AppText>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: mediaColors.background },
  bar: {
    position: "absolute",
    left: spacing.sm,
    right: spacing.base,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  count: { color: mediaColors.foreground },
});
