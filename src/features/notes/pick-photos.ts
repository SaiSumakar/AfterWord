import * as ImagePicker from "expo-image-picker";
import { Linking } from "react-native";

import { showDialog } from "@/components/Dialog";
import { showError } from "@/features/books/book-ui";

/** Opens the camera or the gallery. Resolves to the picked photos' uris, empty if none. */
export async function pickPhotos(source: "camera" | "library"): Promise<string[]> {
  try {
    if (source === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      showDialog("Camera access is off", "Allow it in your device settings.", [
        { text: "Not now", style: "cancel" },
        { text: "Open settings", onPress: () => void Linking.openSettings() },
      ]);
      return [];
    }
    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({ mediaTypes: "images" })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", allowsMultipleSelection: true });
    return result.canceled ? [] : result.assets.map((a) => a.uri);
  } catch (error) {
    showError(error);
    return [];
  }
}
