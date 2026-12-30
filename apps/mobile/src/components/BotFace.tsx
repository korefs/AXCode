import { botExpressionClock, botGaze, botIconXml } from "@t3tools/client-runtime/project-bots";
import type { BotAvatar } from "@t3tools/contracts";
import { useState, useSyncExternalStore } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from "react-native-reanimated";
import { SvgXml } from "react-native-svg";
import { useAppActive } from "../lib/appState";

export function BotFace({
  avatar,
  size,
  working,
}: {
  avatar: BotAvatar;
  size: number;
  working: boolean;
}) {
  const active = useAppActive();
  const reduced = useReducedMotion();
  const [look, setLook] = useState<{ x: number; y: number } | undefined>();
  const clock = botExpressionClock(avatar, working && active && !reduced);
  const pose = useSyncExternalStore(clock.subscribe, clock.getSnapshot);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: withTiming((-size * pose.lift) / 259, { duration: 310 }) },
      { rotate: withTiming(pose.tilt + "deg", { duration: 310 }) },
    ],
  }));
  const expression = look && !reduced ? { ...pose, ...look, smile: true } : pose;
  return (
    <View
      onPointerMove={
        reduced
          ? undefined
          : ({ nativeEvent }) => {
              const { x, y } = botGaze(
                (nativeEvent.offsetX / size - 0.5) * 220,
                (nativeEvent.offsetY / size - 0.5) * 220,
              );
              if (look?.x !== x || look?.y !== y) setLook({ x, y });
            }
      }
      onPointerLeave={() => setLook(undefined)}
      onPointerCancel={() => setLook(undefined)}
    >
      <Animated.View pointerEvents="none" style={style}>
        <SvgXml
          width={size}
          height={size}
          xml={botIconXml(avatar, { ...expression, tilt: 0, lift: 0 })}
        />
      </Animated.View>
    </View>
  );
}
