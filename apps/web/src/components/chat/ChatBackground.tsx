import aurora from "../../../../../assets/landscapes/aurora.png";
import valley from "../../../../../assets/landscapes/valley.png";
import islands from "../../../../../assets/landscapes/islands.png";
import ridge from "../../../../../assets/landscapes/ridge.png";
import auroraLoop from "../../../../../assets/landscapes/aurora.gif";
import valleyLoop from "../../../../../assets/landscapes/valley.gif";
import islandsLoop from "../../../../../assets/landscapes/islands.gif";
import ridgeLoop from "../../../../../assets/landscapes/ridge.gif";
import {
  BACKDROP_LABELS,
  isLandscape,
  type BackdropScene,
} from "@t3tools/client-runtime/chat-backdrop";
import type { ChatBackdrop, ClientSettings } from "@t3tools/contracts";
import { useGT, useMessages, T } from "gt-react";
import { CheckIcon, ImagePlusIcon, MinusIcon } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { useMediaQuery } from "~/hooks/useMediaQuery";
import { useClientSettings } from "~/hooks/useSettings";
import { useChatWallpaper, WALLPAPER_TYPES } from "~/lib/chatWallpaper";
import { observeResize } from "~/lib/observeResize";
import { useOwnerWindow } from "~/lib/ownerWindow";
import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";

const stills = { valley, islands, ridge, aurora };
const loops: Record<BackdropScene, string> = {
  valley: valleyLoop,
  islands: islandsLoop,
  ridge: ridgeLoop,
  aurora: auroraLoop,
};

function sceneImage(preset: ChatBackdrop, active: boolean, custom: string) {
  if (preset === "plain") return "";
  if (preset === "custom") return custom;
  return active ? loops[preset] : stills[preset];
}

function useMotion(enabled: boolean) {
  const view = useOwnerWindow();
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const visible = useSyncExternalStore(
    (notify) => {
      view.document.addEventListener("visibilitychange", notify);
      return () => view.document.removeEventListener("visibilitychange", notify);
    },
    () => !view.document.hidden,
    () => false,
  );
  return enabled && !reduced && visible;
}

// Keep a single image behind both panes. The chat bounds still exclude the terminal and inspector.
function measurePanorama(element: HTMLDivElement | null) {
  const area = element?.parentElement;
  if (!element || !area) return;
  const align = () => {
    const rect = area.getBoundingClientRect();
    element.style.top = rect.top + "px";
    element.style.width = rect.right + "px";
    element.style.height = rect.height + "px";
  };
  align();
  const stop = observeResize(area, align);
  return () => {
    stop();
    element.style.removeProperty("width");
    element.style.removeProperty("height");
    element.style.removeProperty("top");
  };
}

const position = (id: ChatBackdrop) =>
  id === "valley"
    ? "object-[72%_bottom]"
    : id === "islands"
      ? "object-[26%_bottom]"
      : id === "ridge"
        ? "object-[42%_bottom]"
        : "";

export function ChatBackground({
  hasMessages,
  composerInset,
}: {
  hasMessages: boolean;
  composerInset: number;
}) {
  const preset = useClientSettings((s) => s.chatBackdrop);
  const animate = useMotion(useClientSettings((s) => s.chatBackdropMotion));
  const wide = useClientSettings((s) => s.chatBackdropPanorama);
  const desktop = useMediaQuery("md");
  const panorama = wide && desktop;
  const { src: custom } = useChatWallpaper(preset === "custom", animate);
  const src = sceneImage(preset, animate, custom);
  if (!src) return null;
  const landscape = isLandscape(preset);
  return (
    <div
      aria-hidden="true"
      ref={panorama ? measurePanorama : undefined}
      data-ax-panorama={panorama ? "" : undefined}
      data-ax-scene={preset}
      className={cn(
        "pointer-events-none -z-10 overflow-hidden select-none",
        panorama ? "fixed left-0" : "absolute inset-0",
      )}
    >
      <img
        alt=""
        src={src}
        draggable={false}
        style={landscape ? { bottom: `min(30%, ${composerInset}px)` } : undefined}
        className={cn(
          "object-cover",
          landscape
            ? [
                "absolute h-auto max-h-[62%] min-h-[28%] w-full [image-rendering:pixelated] [mask-image:linear-gradient(to_bottom,transparent,black_26%,black_95%,transparent)]",
                position(preset),
                hasMessages ? "opacity-15 dark:opacity-45" : "opacity-25 dark:opacity-90",
              ]
            : [
                "size-full",
                preset === "aurora" ? "opacity-20 dark:opacity-40" : "opacity-20 dark:opacity-35",
              ],
        )}
      />
      {!landscape && (
        <div className="absolute inset-0 bg-linear-to-b from-background/60 via-background/10 to-background/40" />
      )}
    </div>
  );
}

type BackgroundSettings = Pick<
  ClientSettings,
  "chatBackdrop" | "chatBackdropMotion" | "chatBackdropPanorama"
>;

export function BackgroundPicker({
  settings,
  update,
}: {
  settings: BackgroundSettings;
  update: (value: Partial<BackgroundSettings>) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const value = settings.chatBackdrop;
  const animate = useMotion(settings.chatBackdropMotion);
  const { src, hasFile, replace } = useChatWallpaper(true, animate && value === "custom");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const upload = async (image: File | null) => {
    setBusy(true);
    setFailed(false);
    try {
      await replace(image);
      if (image || value === "custom") update({ chatBackdrop: image ? "custom" : "plain" });
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };
  return (
    <div className="grid w-84 max-w-full min-w-0 gap-3">
      <div className="grid grid-cols-3 gap-x-2 gap-y-2.5">
        {(["plain", "aurora", "custom", "valley", "islands", "ridge"] as const).map((id) => {
          const selected = value === id;
          const add = id === "custom" && !hasFile;
          const preview = sceneImage(id, animate && selected, src);
          return (
            <button
              key={id}
              type="button"
              className="group grid min-w-0 cursor-pointer gap-1 rounded-lg text-center text-xs text-muted-foreground hover:text-foreground aria-pressed:text-foreground"
              disabled={busy}
              onClick={() => (add ? picker.current?.click() : update({ chatBackdrop: id }))}
              aria-pressed={add ? undefined : selected}
            >
              <span
                className={cn(
                  "relative flex h-14 items-center justify-center overflow-hidden rounded-lg border border-border bg-background group-hover:border-foreground/40 group-aria-pressed:border-primary group-aria-pressed:ring-1 group-aria-pressed:ring-inset group-aria-pressed:ring-primary",
                  add && "border-dashed",
                )}
              >
                {preview ? (
                  <img
                    alt=""
                    src={preview}
                    className={cn(
                      "absolute inset-0 size-full object-cover",
                      position(id),
                      isLandscape(id) && "[image-rendering:pixelated]",
                    )}
                  />
                ) : add ? (
                  <ImagePlusIcon className="size-4" />
                ) : (
                  <MinusIcon className="size-4 opacity-50" />
                )}
                {selected && !add && (
                  <span className="absolute end-1 bottom-1 rounded-full bg-primary p-0.5 text-primary-foreground">
                    <CheckIcon className="size-3" />
                  </span>
                )}
              </span>
              <span className="truncate">{add ? gt`Choose image` : m(BACKDROP_LABELS[id])}</span>
            </button>
          );
        })}
      </div>
      <input
        ref={picker}
        hidden
        type="file"
        accept={WALLPAPER_TYPES.join(",")}
        onChange={(e) => {
          const image = e.target.files?.[0];
          e.target.value = "";
          if (image) void upload(image);
        }}
      />
      {hasFile && (
        <div className="flex gap-1">
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            <ImagePlusIcon />
            <T>Choose image</T>
          </Button>
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => void upload(null)}>
            <T>Remove</T>
          </Button>
        </div>
      )}
      {failed && (
        <span role="alert" className="text-xs text-destructive-foreground">
          <T>Choose a PNG, JPEG, WebP or GIF up to 32 MB.</T>
        </span>
      )}
      <div className="grid gap-3 border-t border-border/60 pt-3 text-sm">
        <label className="flex items-center justify-between gap-3">
          <T>Animate background</T>
          <Switch
            checked={settings.chatBackdropMotion}
            onCheckedChange={(chatBackdropMotion) => update({ chatBackdropMotion })}
            aria-label={gt`Animate background`}
          />
        </label>
        <label className="flex items-center justify-between gap-3">
          <T>Extend behind sidebar</T>
          <Switch
            checked={settings.chatBackdropPanorama}
            onCheckedChange={(chatBackdropPanorama) => update({ chatBackdropPanorama })}
            aria-label={gt`Extend behind sidebar`}
          />
        </label>
      </div>
    </div>
  );
}
