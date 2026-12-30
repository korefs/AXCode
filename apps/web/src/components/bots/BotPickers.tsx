import { useAtomValue } from "@effect/atom-react";
import {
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
    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-foreground/[.025] px-3 py-3.5">
      <div className="hidden shrink-0 place-items-center sm:grid">
        <BotAvatar avatar={avatar} size={68} />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div role="group" aria-label={gt`Avatar`} className="grid grid-cols-8 gap-0.5">
          {BOT_SHAPES.map((shape) => (
            <button
              type="button"
              key={shape}
              aria-label={m(BOT_SHAPE_LABELS[shape])}
              aria-pressed={shape === avatar.shape}
              onClick={() => setAvatar({ ...avatar, shape })}
              className="grid h-9 cursor-pointer place-items-center rounded-lg hover:bg-foreground/5 aria-pressed:bg-foreground/10 aria-pressed:ring-1 aria-pressed:ring-foreground/35 aria-pressed:ring-inset"
            >
              <BotAvatar avatar={{ ...avatar, shape }} size={26} />
            </button>
          ))}
        </div>
        <div role="group" aria-label={gt`Color`} className="grid grid-cols-11">
          {BOT_COLORS.map((color) => (
            <button
              type="button"
              key={color}
              aria-label={m(BOT_COLOR_LABELS[color])}
              aria-pressed={color === avatar.color}
              onClick={() => setAvatar({ ...avatar, color })}
              className="group grid h-7 cursor-pointer place-items-center rounded-full"
            >
              <span
                className="size-4 rounded-full border border-black/10 group-hover:scale-110 group-aria-pressed:ring-2 group-aria-pressed:ring-foreground group-aria-pressed:ring-inset group-aria-pressed:scale-125"
                style={{ backgroundColor: BOT_PALETTE[color] }}
              />
            </button>
          ))}
        </div>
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
