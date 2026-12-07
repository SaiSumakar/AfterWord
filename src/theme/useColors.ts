import { useColorScheme } from "react-native";

import { darkColors, lightColors } from "./colors";

export function useColors() {
  return useColorScheme() === "dark" ? darkColors : lightColors;
}
