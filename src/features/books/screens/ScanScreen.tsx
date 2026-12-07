import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useRef } from "react";
import { Linking, StyleSheet, View } from "react-native";

import { showDialog } from "@/components/Dialog";
import { AppText, BackButton, Button, EmptyState, Header, Screen } from "@/components/ui";
import { useBooks } from "@/features/books/hooks/useBooks";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { useColors } from "@/theme/useColors";

export default function ScanScreen() {
  return (
    <Screen>
      <Header title="Scan barcode" left={<BackButton />} />
      <Scanner />
    </Screen>
  );
}

function Scanner() {
  const colors = useColors();
  const [permission, requestPermission] = useCameraPermissions();
  const done = useRef(false);
  const { books } = useBooks();

  const toForm = (isbn?: string) =>
    router.replace({ pathname: "/books/add", params: isbn ? { isbn } : {} });

  if (!permission?.granted) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <EmptyState title="Camera access needed" message="It is only used to read the barcode.">
          <Button
            title={permission?.canAskAgain === false ? "Open settings" : "Allow camera"}
            onPress={permission?.canAskAgain === false ? () => Linking.openSettings() : requestPermission}
          />
          <Button secondary title="Enter manually" onPress={() => toForm()} />
        </EmptyState>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <CameraView
        style={StyleSheet.absoluteFill}
        barcodeScannerSettings={{ barcodeTypes: ["ean13"] }}
        onBarcodeScanned={({ data }) => {
          // 978/979 prefixes are books; the callback fires repeatedly.
          if (done.current || !/^97[89]\d{10}$/.test(data)) return;
          done.current = true;
          const owned = books.find((book) => book.isbn === data);
          if (!owned) return toForm(data);
          router.replace({ pathname: "/books/[id]", params: { id: owned.id } });
          showDialog("Already in your library", owned.title);
        }}
      />
      <View style={styles.overlay}>
        <View style={[styles.guide, { borderColor: colors.primary }]} />
        <AppText style={styles.hint}>Point at the barcode on the back cover</AppText>
        <Button secondary title="Enter manually" onPress={() => toForm()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.xl },
  guide: { width: "75%", height: 140, borderWidth: 2, borderRadius: radius.lg },
  hint: { color: "#FFFFFF" },
});
