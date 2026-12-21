import { Image } from "expo-image";

import { T3_CODE_BRAND_MARK_SOURCE } from "./brandAssets";

export function T3Wordmark({ height }: { readonly height: number }) {
  return (
    <Image
      source={T3_CODE_BRAND_MARK_SOURCE}
      accessibilityIgnoresInvertColors
      style={{ width: height, height }}
    />
  );
}
