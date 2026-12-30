import * as Schema from "effect/Schema";
import { type ChatBackdrop, Landscape } from "@t3tools/contracts";
import { msg } from "gt-i18n";

export const isLandscape = Schema.is(Landscape);
export const BACKDROP_PRESETS = ["plain", "aurora", ...Landscape.literals] as const;
export type BackdropScene = Exclude<(typeof BACKDROP_PRESETS)[number], "plain">;
export const WALLPAPER_MAX_BYTES = 32 * 1024 * 1024;
export type BackdropPreset = (typeof BACKDROP_PRESETS)[number];
export const WallpaperId = Schema.String.check(Schema.isPattern(/^[a-f0-9-]{36}$/i)).pipe(
  Schema.brand("WallpaperId"),
);
export const isWallpaperId = Schema.is(WallpaperId);
export const MobileBackdrop = Schema.Union([Schema.Literals(BACKDROP_PRESETS), WallpaperId]);
export type MobileBackdrop = typeof MobileBackdrop.Type;
export const isMobileBackdrop = Schema.is(MobileBackdrop);
export const wallpaperFilename = (id: typeof WallpaperId.Type) => "axcode-wallpaper-" + id;
export const BACKDROP_CONTROLS = {
  browse: msg("Browse backgrounds"),
  previous: msg("Previous background"),
  next: msg("Next background"),
};

export function backdropNeighbors(current: ChatBackdrop | MobileBackdrop) {
  const index = BACKDROP_PRESETS.findIndex((id) => id === current);
  return {
    previous: BACKDROP_PRESETS.at(index > 0 ? index - 1 : -1) ?? "plain",
    next: BACKDROP_PRESETS[index + 1] ?? "plain",
  };
}

export const BACKDROP_LABELS = {
  valley: msg("Moonlit valley"),
  islands: msg("Silent isles"),
  ridge: msg("Lookout"),
  starlight: msg("Starry night"),
  fireflies: msg("Fireflies"),
  dunes: msg("Amber dunes"),
  beacon: msg("Violet coast"),
  plain: msg("Plain"),
  aurora: msg("Aurora"),
  custom: msg("Your image"),
} satisfies Record<ChatBackdrop, string>;
