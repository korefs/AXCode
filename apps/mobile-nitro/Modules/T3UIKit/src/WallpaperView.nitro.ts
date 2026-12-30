import { Android, iOS } from "nitro-core";
import type { View } from "nitro-ui-renderer/hybrids";

export * from "#nitro/WallpaperView";

@iOS({ language: "swift", implementation: { className: "HybridWallpaperView" } })
@Android({ language: "kotlin", implementation: { className: "HybridWallpaperView" } })
export declare class WallpaperView extends View {
  public constructor();
  source: string;
}
