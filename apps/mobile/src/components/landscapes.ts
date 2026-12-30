import { File, Paths } from "expo-file-system";
import {
  isWallpaperId,
  wallpaperFilename,
  type MobileBackdrop,
  type BackdropScene,
} from "@t3tools/client-runtime/chat-backdrop";

const stills: Record<BackdropScene, number> = {
  valley: require("../../../../assets/landscapes/valley.png"),
  islands: require("../../../../assets/landscapes/islands.png"),
  ridge: require("../../../../assets/landscapes/ridge.png"),
  starlight: require("../../../../assets/landscapes/starlight.png"),
  fireflies: require("../../../../assets/landscapes/fireflies.png"),
  dunes: require("../../../../assets/landscapes/dunes.png"),
  beacon: require("../../../../assets/landscapes/beacon.png"),
  aurora: require("../../../../assets/landscapes/aurora.png"),
};
const loops: Record<BackdropScene, number> = {
  valley: require("../../../../assets/landscapes/valley.gif"),
  islands: require("../../../../assets/landscapes/islands.gif"),
  ridge: require("../../../../assets/landscapes/ridge.gif"),
  starlight: require("../../../../assets/landscapes/starlight.gif"),
  fireflies: require("../../../../assets/landscapes/fireflies.gif"),
  dunes: require("../../../../assets/landscapes/dunes.gif"),
  beacon: require("../../../../assets/landscapes/beacon.gif"),
  aurora: require("../../../../assets/landscapes/aurora.gif"),
};
export function sceneAsset(id: Exclude<MobileBackdrop, "plain">, motion: boolean) {
  if (isWallpaperId(id)) return { uri: new File(Paths.document, wallpaperFilename(id)).uri };
  return motion ? loops[id] : stills[id];
}
