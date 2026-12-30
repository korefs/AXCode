import aurora from "../../../../../assets/landscapes/aurora.png";
import valley from "../../../../../assets/landscapes/valley.png";
import islands from "../../../../../assets/landscapes/islands.png";
import ridge from "../../../../../assets/landscapes/ridge.png";
import starlight from "../../../../../assets/landscapes/starlight.png";
import fireflies from "../../../../../assets/landscapes/fireflies.png";
import dunes from "../../../../../assets/landscapes/dunes.png";
import beacon from "../../../../../assets/landscapes/beacon.png";
import auroraLoop from "../../../../../assets/landscapes/aurora.gif";
import valleyLoop from "../../../../../assets/landscapes/valley.gif";
import islandsLoop from "../../../../../assets/landscapes/islands.gif";
import ridgeLoop from "../../../../../assets/landscapes/ridge.gif";
import starlightLoop from "../../../../../assets/landscapes/starlight.gif";
import firefliesLoop from "../../../../../assets/landscapes/fireflies.gif";
import dunesLoop from "../../../../../assets/landscapes/dunes.gif";
import beaconLoop from "../../../../../assets/landscapes/beacon.gif";
import {
  BACKDROP_CONTROLS,
  BACKDROP_LABELS,
  BACKDROP_PRESETS,
  backdropNeighbors,
  isLandscape,
  type BackdropScene,
} from "@t3tools/client-runtime/chat-backdrop";
import type { ChatBackdrop, ClientSettings } from "@t3tools/contracts";
import { useGT, useMessages, T } from "gt-react";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ImagePlusIcon,
  LayoutGridIcon,
  MinusIcon,
} from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { useMediaQuery } from "~/hooks/useMediaQuery";
import { useClientSettings } from "~/hooks/useSettings";
import { useChatWallpaper, WALLPAPER_TYPES } from "~/lib/chatWallpaper";
import { observeResize } from "~/lib/observeResize";
import { useOwnerWindow } from "~/lib/ownerWindow";
import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";

const scenes = {
  valley: { still: valley, loop: valleyLoop, position: "object-[72%_bottom]" },
  islands: { still: islands, loop: islandsLoop, position: "object-[26%_bottom]" },
  ridge: { still: ridge, loop: ridgeLoop, position: "object-[42%_bottom]" },
  starlight: { still: starlight, loop: starlightLoop, position: "object-[66%_bottom]" },
  fireflies: { still: fireflies, loop: firefliesLoop, position: "object-[38%_bottom]" },
  dunes: { still: dunes, loop: dunesLoop, position: "object-[64%_bottom]" },
  beacon: { still: beacon, loop: beaconLoop, position: "object-[72%_bottom]" },
  aurora: { still: aurora, loop: auroraLoop, position: "" },
} satisfies Record<BackdropScene, { still: string; loop: string; position: string }>;

function sceneImage(preset: ChatBackdrop, active: boolean, custom: string) {
  if (preset === "plain") return "";
  if (preset === "custom") return custom;
  return active ? scenes[preset].loop : scenes[preset].still;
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
                scenes[preset].position,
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

type BackgroundSettings = Pick<ClientSettings, "chatBackdrop" | "chatBackdropMotion">;

function BackgroundPreview({ id, src }: { id: ChatBackdrop; src: string }) {
  return src ? (
    <img
      alt=""
      draggable={false}
      src={src}
      className={cn(
        "size-full object-cover",
        isLandscape(id) && [scenes[id].position, "[image-rendering:pixelated]"],
      )}
    />
  ) : (
    <MinusIcon className="size-4 text-muted-foreground" />
  );
}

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
  const [open, setOpen] = useState(false);
  const { src, hasFile, replace } = useChatWallpaper(
    open || value === "custom",
    animate && value === "custom",
  );
  const { previous, next } = backdropNeighbors(value);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const choose = (chatBackdrop: ChatBackdrop) => {
    update({ chatBackdrop });
    setFailed(false);
    setOpen(false);
  };
  const upload = async (image: File | null) => {
    setBusy(true);
    setFailed(false);
    try {
      await replace(image);
      if (image || value === "custom") choose(image ? "custom" : "plain");
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };
  const error = failed && (
    <span role="alert" className="text-xs text-destructive-foreground">
      <T>Choose a PNG, JPEG, WebP or GIF up to 32 MB.</T>
    </span>
  );
  return (
    <div className="grid w-full min-w-0 gap-2 @min-[32rem]/settings-row:w-80">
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
      <Dialog open={open} onOpenChange={setOpen}>
        <div
          role="group"
          aria-label={gt`Chat background`}
          className="relative overflow-hidden rounded-xl border border-border bg-muted/25"
          onKeyDown={(e) => {
            if (busy || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            e.stopPropagation();
            choose(e.key === "ArrowLeft" ? previous : next);
          }}
        >
          <DialogTrigger
            disabled={busy}
            title={m(BACKDROP_CONTROLS.browse)}
            render={
              <button
                type="button"
                className="group block w-full cursor-pointer rounded-xl text-start outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              />
            }
          >
            <span className="flex aspect-3/1 items-center justify-center overflow-hidden bg-background">
              <BackgroundPreview id={value} src={sceneImage(value, animate, src)} />
            </span>
            <span className="flex h-10 items-center gap-1.5 ps-2.5 pe-30 text-xs font-medium sm:gap-2 sm:ps-3 sm:pe-28 sm:text-sm">
              <LayoutGridIcon className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
              <span aria-live="polite" className="line-clamp-2 min-w-0 leading-tight">
                {m(BACKDROP_LABELS[value])}
              </span>
            </span>
          </DialogTrigger>
          <div className="absolute end-1.5 bottom-0 flex h-10 items-center gap-0.5">
            <Button
              size="icon-sm-pill"
              variant="ghost-muted"
              disabled={busy}
              aria-label={m(BACKDROP_CONTROLS.previous)}
              title={m(BACKDROP_LABELS[previous])}
              onClick={() => choose(previous)}
            >
              <ChevronLeftIcon />
            </Button>
            <Button
              size="icon-sm-pill"
              variant="ghost-muted"
              disabled={busy}
              aria-label={m(BACKDROP_CONTROLS.next)}
              title={m(BACKDROP_LABELS[next])}
              onClick={() => choose(next)}
            >
              <ChevronRightIcon />
            </Button>
            <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
            <Button
              size="icon-sm-pill"
              variant="ghost-muted"
              disabled={busy}
              aria-label={gt`Choose image`}
              title={gt`Choose image`}
              onClick={() => picker.current?.click()}
            >
              <ImagePlusIcon />
            </Button>
          </div>
        </div>
        <DialogPopup>
          <DialogHeader>
            <DialogTitle>{m(BACKDROP_CONTROLS.browse)}</DialogTitle>
          </DialogHeader>
          <DialogPanel>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {BACKDROP_PRESETS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="group grid min-w-0 cursor-pointer gap-1.5 rounded-lg text-center text-xs text-muted-foreground hover:text-foreground focus-visible:outline-ring aria-pressed:text-foreground"
                  disabled={busy}
                  onClick={() => choose(id)}
                  aria-pressed={value === id}
                >
                  <span className="relative flex aspect-5/2 items-center justify-center overflow-hidden rounded-lg border border-border bg-background group-hover:border-foreground/40 group-aria-pressed:border-primary group-aria-pressed:ring-1 group-aria-pressed:ring-inset group-aria-pressed:ring-primary">
                    <BackgroundPreview id={id} src={sceneImage(id, false, "")} />
                    {value === id && (
                      <span className="absolute end-1 bottom-1 rounded-full bg-primary p-0.5 text-primary-foreground">
                        <CheckIcon className="size-3" />
                      </span>
                    )}
                  </span>
                  <span className="truncate">{m(BACKDROP_LABELS[id])}</span>
                </button>
              ))}
            </div>
            {open && error}
          </DialogPanel>
          <DialogFooter>
            {hasFile && (
              <>
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => void upload(null)}>
                  <T>Remove</T>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  aria-pressed={value === "custom"}
                  onClick={() => choose("custom")}
                >
                  {src && <img className="h-5 w-8 rounded-sm object-cover" src={src} alt="" />}
                  {m(BACKDROP_LABELS.custom)}
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => picker.current?.click()}
            >
              <ImagePlusIcon />
              <T>Choose image</T>
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
      {!open && error}
    </div>
  );
}
