import { DicesIcon, RotateCcwIcon } from "lucide-react";
import { useAtomValue } from "@effect/atom-react";
import {
  BOT_FINISHES,
  BOT_FINISH_LABELS,
  DEFAULT_BOT_APPEARANCE,
  BOT_COLORS,
  BOT_PALETTE,
  BOT_COLOR_LABELS,
  BOT_SHAPES,
  BOT_SHAPE_LABELS,
} from "@t3tools/client-runtime/project-bots";
import type { BotAppearance, EnvironmentId, ModelSelection, ProjectId } from "@t3tools/contracts";
import { createModelSelection } from "@t3tools/shared/model";
import { useGT, useMessages } from "gt-react";
import { useEnvironmentSettings } from "~/hooks/useSettings";
import { getCustomModelOptionsByInstance } from "~/modelSelection";
import { providerInstanceEntriesFor } from "~/providerInstances";
import { providersIgnoringCheckedAtAtom } from "~/state/server";
import { ProviderModelPicker } from "../chat/ProviderModelPicker";
import { TraitsPicker } from "../chat/TraitsPicker";
import { BotAvatar } from "./BotAvatar";

export function BotAvatarPicker({
  avatar,
  setAvatar,
}: {
  avatar: BotAppearance;
  setAvatar: (avatar: BotAppearance) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  return (
    <div className="grid min-w-0 gap-3 rounded-2xl border border-border/60 bg-foreground/[.025] p-3">
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          aria-label={gt`Randomize`}
          className="rounded-lg p-2 text-muted-foreground hover:bg-foreground/10"
          onClick={() => {
            const [a, b, c] = crypto.getRandomValues(new Uint32Array(3));
            setAvatar({
              shape: BOT_SHAPES[a! % BOT_SHAPES.length]!,
              color: BOT_COLORS[b! % BOT_COLORS.length]!,
              finish: BOT_FINISHES[c! % BOT_FINISHES.length]!,
            });
          }}
        >
          <DicesIcon className="size-4" />
        </button>
        <BotAvatar avatar={avatar} size={84} />
        <button
          type="button"
          aria-label={gt`Reset`}
          className="rounded-lg p-2 text-muted-foreground hover:bg-foreground/10"
          onClick={() => setAvatar(DEFAULT_BOT_APPEARANCE)}
        >
          <RotateCcwIcon className="size-4" />
        </button>
      </div>
      <div
        role="group"
        aria-label={gt`Avatar`}
        className="grid max-h-64 grid-cols-[repeat(auto-fit,minmax(46px,1fr))] gap-1 overflow-y-auto border-y border-border/60 py-2"
      >
        {BOT_SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            aria-label={m(BOT_SHAPE_LABELS[shape])}
            aria-pressed={shape === avatar.shape}
            onClick={() => setAvatar({ ...avatar, shape })}
            className="grid h-11 cursor-pointer place-items-center rounded-xl hover:bg-foreground/5 aria-pressed:bg-foreground/10 aria-pressed:ring-1 aria-pressed:ring-foreground/35 aria-pressed:ring-inset"
          >
            <BotAvatar avatar={{ ...avatar, shape }} size={37} />
          </button>
        ))}
      </div>
      <div role="group" aria-label={gt`Color`} className="flex flex-wrap justify-center gap-1.5">
        {BOT_COLORS.map((color) => (
          <button
            type="button"
            key={color}
            aria-label={m(BOT_COLOR_LABELS[color])}
            aria-pressed={!avatar.tint && color === avatar.color}
            onClick={() => setAvatar({ ...avatar, tint: undefined, color })}
            className="size-5 cursor-pointer rounded-full border border-black/10 hover:scale-110 aria-pressed:ring-2 aria-pressed:ring-foreground aria-pressed:ring-inset aria-pressed:scale-110"
            style={{ backgroundColor: BOT_PALETTE[color] }}
          />
        ))}
        <label
          className="relative size-5 cursor-pointer overflow-hidden rounded-full has-focus-visible:ring-2 has-focus-visible:ring-inset"
          style={{
            background:
              avatar.tint ?? "conic-gradient(#ff4360,#ffb000,#22c55e,#00bcff,#8844ff,#ff4360)",
            outline: avatar.tint ? "2px solid currentColor" : "",
            outlineOffset: 2,
          }}
        >
          <input
            type="color"
            value={avatar.tint ?? BOT_PALETTE[avatar.color]}
            aria-label={gt`Custom color`}
            onChange={(e) => setAvatar({ ...avatar, tint: e.currentTarget.value })}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
      <div className="flex items-center justify-between gap-1 text-xs text-muted-foreground">
        <span>{gt`Surface finish`}</span>
        <div className="flex items-center gap-2">
          {gt`Face`}
          {(["black", "white"] as const).map((ink) => (
            <button
              type="button"
              key={ink}
              aria-label={ink === "white" ? gt`White` : gt`Black`}
              aria-pressed={(avatar.ink ?? "black") === ink}
              onClick={() => setAvatar({ ...avatar, ink })}
              style={{ backgroundColor: ink }}
              className="size-4 rounded-full border border-foreground/20 aria-pressed:ring-1 aria-pressed:ring-foreground aria-pressed:ring-inset aria-pressed:scale-110"
            />
          ))}
        </div>
      </div>
      <div
        role="group"
        aria-label={gt`Surface finish`}
        className="flex rounded-full bg-foreground/5 p-1"
      >
        {BOT_FINISHES.map((finish) => (
          <button
            key={finish}
            type="button"
            aria-pressed={(avatar.finish ?? "smooth") === finish}
            onClick={() => setAvatar({ ...avatar, finish })}
            className="min-w-0 flex-1 cursor-pointer truncate rounded-full py-1.5 text-xs text-muted-foreground hover:text-foreground aria-pressed:bg-foreground/15 aria-pressed:text-foreground"
          >
            {m(BOT_FINISH_LABELS[finish])}
          </button>
        ))}
      </div>
    </div>
  );
}

export function BotModelPicker({
  environmentId,
  projectId,
  active,
  saving,
  selectModel,
}: {
  environmentId: EnvironmentId;
  projectId: ProjectId;
  active: ModelSelection;
  saving: boolean;
  selectModel: (model: ModelSelection) => void;
}) {
  const settings = useEnvironmentSettings(environmentId);
  const providers = useAtomValue(providersIgnoringCheckedAtAtom(environmentId));
  const entries = providerInstanceEntriesFor(providers, settings, projectId);
  const entry = entries.find(
    (e) => e.instanceId === active.instanceId && e.enabled && e.installed && e.isAvailable,
  );
  return (
    <div className="flex flex-wrap items-center gap-1">
      <ProviderModelPicker
        environmentId={environmentId}
        activeInstanceId={active.instanceId}
        model={active.model}
        lockedProvider={null}
        instanceEntries={entries}
        modelOptionsByInstance={getCustomModelOptionsByInstance(
          settings,
          providers,
          active.instanceId,
          active.model,
        )}
        isComposerOwned={false}
        disabled={saving}
        onInstanceModelChange={(id, model) => {
          if (id !== active.instanceId || model !== active.model) {
            selectModel(createModelSelection(id, model));
          }
        }}
      />
      {entry && (
        <TraitsPicker
          provider={entry.driverKind}
          instanceId={active.instanceId}
          models={entry.models}
          model={active.model}
          modelOptions={active.options}
          allowPromptInjectedEffort={false}
          disabled={saving}
          onModelOptionsChange={(options) =>
            selectModel(createModelSelection(active.instanceId, active.model, options))
          }
        />
      )}
    </div>
  );
}
