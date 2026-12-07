import * as Network from "expo-network";
import { router } from "expo-router";
import { Alert } from "react-native";

/** Open the barcode scanner. Looking up a scanned ISBN is the one thing that needs internet. */
export async function openScanner() {
  const { isConnected, isInternetReachable } = await Network.getNetworkStateAsync().catch(
    (): Network.NetworkState => ({}),
  );
  if (isConnected === false || isInternetReachable === false) {
    Alert.alert("You're offline", "Connect to the internet to scan a book by ISBN.", [
      { text: "Enter manually", onPress: () => router.push("/books/add") },
      { text: "OK", style: "cancel" },
    ]);
    return;
  }
  router.push("/books/scan");
}
