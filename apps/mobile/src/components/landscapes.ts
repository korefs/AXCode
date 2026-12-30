import type { BackdropScene } from "@t3tools/client-runtime/chat-backdrop";

const stills: Record<BackdropScene, number> = {
  valley: require("../../../../assets/landscapes/valley.png"),
  islands: require("../../../../assets/landscapes/islands.png"),
  ridge: require("../../../../assets/landscapes/ridge.png"),
  aurora: require("../../../../assets/landscapes/aurora.png"),
};
const loops: Record<BackdropScene, number> = {
  valley: require("../../../../assets/landscapes/valley.gif"),
  islands: require("../../../../assets/landscapes/islands.gif"),
  ridge: require("../../../../assets/landscapes/ridge.gif"),
  aurora: require("../../../../assets/landscapes/aurora.gif"),
};
export const sceneAsset = (id: BackdropScene, motion: boolean) => (motion ? loops[id] : stills[id]);
