import { WallpaperView } from "app-t3uikit";
import {
  isLandscape,
  isWallpaperId,
  wallpaperFilename,
  type MobileBackdrop,
} from "@t3tools/client-runtime/chat-backdrop";
import {
  Image,
  registerView,
  type SharedViewProps,
  View,
  viewPropsSetters,
} from "nitro-ui-renderer";
import { ImageLoader } from "nitro-ui-renderer/hybrids";
import { useMemo } from "react";
import { useAppForeground, useIsFocused } from "../lib/screenState.ts";
import { t3Platform } from "../platform/native.ts";
import { landscapes } from "./landscapes.ts";

interface WallpaperProps extends SharedViewProps {
  source: string;
}

declare module "nitro-ui-renderer" {
  interface ViewDefinitionMap {
    WallpaperView: { view: WallpaperView; props: WallpaperProps };
  }
}

const Animation = registerView("WallpaperView", () => new WallpaperView(), {
  ...viewPropsSetters,
  source: (view, value) => {
    view.source = value ?? "";
  },
});
const FILL = { position: "absolute", top: 0, bottom: 0, right: 0, left: 0 } as const;

export function Wallpaper({
  backdrop,
  animate,
  opacity = 1,
  preview = false,
}: {
  backdrop: Exclude<MobileBackdrop, "plain">;
  animate: boolean;
  opacity?: number;
  preview?: boolean;
}) {
  const focused = useIsFocused();
  const active = useAppForeground();
  const source = isWallpaperId(backdrop) ? wallpaperFilename(backdrop) : backdrop;
  const still = useMemo(
    () =>
      isWallpaperId(backdrop)
        ? new ImageLoader(() => t3Platform().readCacheFileBytes(source), { allowCaching: true })
        : landscapes[backdrop],
    [backdrop, source],
  );
  return (
    <View
      layout={
        preview
          ? { height: 112 }
          : isLandscape(backdrop)
            ? { position: "absolute", left: 0, right: 0, bottom: 96, height: 192 }
            : FILL
      }
      style={{ opacity }}
    >
      <Image image={still} layout={FILL} resizeMode={isLandscape(backdrop) ? "contain" : "cover"} />
      {animate && active && focused ? <Animation layout={FILL} source={source} /> : null}
    </View>
  );
}
