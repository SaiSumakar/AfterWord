import { useEffect, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

/** Fades its children in and out while `active`; stays dimmed with reduce motion on. */
export function Pulse({
  active,
  style,
  children,
}: {
  active: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (!active) opacity.set(1);
    else if (reduceMotion) opacity.set(0.5);
    else opacity.set(withRepeat(withTiming(0.4, { duration: 700 }), -1, true));
  }, [active, reduceMotion, opacity]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
