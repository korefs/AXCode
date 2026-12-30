import { botExpressionClock, botIconXml } from "@t3tools/client-runtime/project-bots";
import type { BotAvatar } from "@t3tools/contracts";
import { Image } from "nitro-ui-renderer";
import { useSyncExternalStore } from "react";
import { useAppForeground } from "../lib/screenState.ts";
import { svgImageLoaderFor } from "./RemoteImage.tsx";

export function BotFace({
  avatar,
  working,
  size,
}: {
  avatar: BotAvatar;
  working: boolean;
  size: number;
}) {
  const foreground = useAppForeground();
  const clock = botExpressionClock(avatar, working && foreground);
  const expression = useSyncExternalStore(clock.subscribe, clock.getSnapshot);
  return (
    <Image
      image={svgImageLoaderFor(
        "data:image/svg+xml," + encodeURIComponent(botIconXml(avatar, expression)),
        size * 3,
      )}
      layout={{ width: size, height: size }}
    />
  );
}
