import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { BotScopeFields } from "./BotScopeFields";
import { projectEnvironment } from "~/state/projects";
import {
  botScopeForProject,
  botProfileDraft,
  botProfileUpdate,
} from "@t3tools/client-runtime/project-bots";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  AuthOrchestrationOperateScope,
  type ProjectBot,
  type ServerProvider,
  type ModelSelection,
  type AgentMemory,
} from "@t3tools/contracts";
import { createModelSelection } from "@t3tools/shared/model";
import { useGT, useMessages, T } from "gt-react";
import {
  ArrowUpIcon,
  CalendarClockIcon,
  ChevronRightIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react";
import { useState } from "react";
import { getBotChatWidth, setBotChatWidth } from "@t3tools/client-runtime/chat-width";
import type { ChatWidth } from "@t3tools/contracts/settings";
import { ChatWidthPicker } from "../chat/ChatWidthPicker";
import { persistClientSettingsUpdate, useEnvironmentSettings } from "~/hooks/useSettings";
import { providerInstanceEntriesFor } from "~/providerInstances";
import { useEnvironmentQuery } from "~/state/query";
import { providersIgnoringCheckedAtAtom, serverEnvironment } from "~/state/server";
import { useEnvironmentScope } from "~/state/session";
import { threadEnvironment } from "~/state/threads";
import { orchestrationEnvironment } from "~/state/orchestration";
import { useOrchestrationCommand } from "~/state/use-orchestration-command";
import { useAtomCommand } from "~/state/use-atom-command";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  DialogFooter,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { ConnectedApps } from "./ConnectedApps";
import { BotAvatar } from "./BotAvatar";
import { BotAvatarPicker, BotModelPicker } from "./BotPickers";

export default function BotDetails({
  thread,
  profile,
  skills,
  working,
  onFreshStart,
  onSchedule,
  onClose,
}: {
  thread: EnvironmentThreadShell;
  profile: ProjectBot;
  skills: ServerProvider["skills"];
  working: boolean;
  onFreshStart: (() => void) | undefined;
  onSchedule: () => void;
  onClose: () => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const { environmentId, projectId, id: threadId } = thread;
  const [panel, setPanel] = useState<"details" | "skills" | "apps" | "memory">("details");
  const [initial] = useState(() => botProfileDraft(profile, thread.title, thread.modelSelection));
  const [scope, setScope] = useState(initial.scope);
  const [primary, setPrimary] = useState(projectId);
  const canMove = useAtomValue(
    projectEnvironment.moveThreadWorkspace.permissionAtom(environmentId),
  );
  const move = useAtomCommand(projectEnvironment.moveThreadWorkspace, { reportFailure: false });
  const [avatar, setAvatar] = useState(initial.avatar);
  const [editIdentity, setEditIdentity] = useState(false);
  const [title, setTitle] = useState(thread.title);
  const [instructions, setInstructions] = useState(profile.instructions ?? "");
  const [model, setModel] = useState(thread.modelSelection);
  const [backups, setBackups] = useState<readonly ModelSelection[]>(profile.fallbackModels ?? []);
  const [memory, setMemory] = useState<{
    engine: AgentMemory;
    previous: string;
    text: string;
  } | null>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const settings = useEnvironmentSettings(environmentId);
  const botRef = { environmentId, threadId };
  const [initialWidth] = useState(() => getBotChatWidth(settings, botRef));
  const [width, setWidth] = useState<ChatWidth | null>(initialWidth);
  const providers = useAtomValue(providersIgnoringCheckedAtAtom(environmentId));
  const entries = providerInstanceEntriesFor(providers, settings, primary);
  const provider = entries.find((e) => e.instanceId === model.instanceId);
  const tasks = useEnvironmentQuery(
    allowed ? serverEnvironment.scheduledTasksLive({ environmentId, input: {} }) : null,
  );
  const count = tasks.data?.tasks.filter((t) => t.threadId === threadId).length;
  const update = useOrchestrationCommand(threadEnvironment.updateMetadata, {
    reportFailure: false,
  });
  const appsSupported = useAtomValue(serverEnvironment.configValueAtom(environmentId))?.environment
    .capabilities.botApps;
  const canManageApps = useAtomValue(serverEnvironment.botApps.permissionAtom(environmentId));
  const canReadMemory = useAtomValue(
    orchestrationEnvironment.botMemory.permissionAtom(environmentId),
  );
  const access = useAtomCommand(orchestrationEnvironment.botMemory, { reportFailure: false });
  const getMemory = async () => {
    if (loading || memory || !canReadMemory) return;
    setLoading(true);
    setError(null);
    const result = await access({ environmentId, input: { threadId } });
    setLoading(false);
    if (result._tag === "Failure")
      setError(
        thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt`Could not load memory`,
      );
    else
      setMemory({
        engine: result.value.engine,
        previous: result.value.text,
        text: result.value.text,
      });
  };
  const changedMemory = memory && memory.text !== memory.previous;
  const profileUpdate = botProfileUpdate(
    threadId,
    {
      title,
      avatar,
      scope: botScopeForProject(scope, primary),
      instructions,
      models: [model, ...backups],
    },
    initial,
  );
  const changedModel = !!profileUpdate?.modelSelection;
  const changedProfile = !!(profileUpdate?.botProfile || profileUpdate?.title);
  const changed =
    primary !== projectId ||
    changedProfile ||
    changedModel ||
    changedMemory ||
    width !== initialWidth;
  const persist = async () => {
    if (changedMemory) {
      const result = await access({ environmentId, input: { threadId, update: memory } });
      if (result._tag === "Failure") {
        setError(
          thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt`Could not save memory`,
        );
        return;
      }
      setMemory({
        engine: result.value.engine,
        previous: result.value.text,
        text: result.value.text,
      });
      if (result.value.synced === false) {
        setError(gt`Saved on this server. The memory provider did not sync.`);
        return;
      }
    }
    if (primary !== projectId) {
      const result = await move({
        environmentId,
        input: { threadId, target: { type: "project", projectId: primary } },
      });
      if (result._tag === "Failure") {
        setError(
          thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt`Could not save changes`,
        );
        return;
      }
    }
    if (profileUpdate && (changedModel || changedProfile)) {
      const result = await update({ environmentId, input: profileUpdate });
      if (result._tag === "Failure") {
        setError(
          thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt`Could not save changes`,
        );
        return;
      }
    }
    if (width !== initialWidth) {
      await persistClientSettingsUpdate((current) => ({
        ...current,
        botChatWidthOverrides: setBotChatWidth(current, botRef, width),
      }));
    }
    onClose();
  };
  const save = async () => {
    if (!changed || saving || !allowed || !title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await persist();
    } catch (error) {
      setError(thrownErrorMessage(error, m) ?? gt`Could not save changes`);
    }
    setSaving(false);
  };
  const used = [model, ...backups];
  const unused = entries
    .filter((e) => e.enabled && e.installed && e.isAvailable)
    .flatMap((e) => e.models.map((item) => createModelSelection(e.instanceId, item.slug)))
    .find(
      (option) =>
        !used.some((item) => item.instanceId === option.instanceId && item.model === option.model),
    );
  const duplicate = used.some(
    (item, i) =>
      used.findIndex(
        (other) => other.instanceId === item.instanceId && other.model === item.model,
      ) !== i,
  );
  const matchingSkills = skills.filter(
    (s) =>
      s.enabled &&
      [s.name, s.displayName, s.description]
        .join(" ")
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  const pickProps = { environmentId, projectId: primary, saving: !allowed || saving || working };
  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value && !saving) onClose();
      }}
      disablePointerDismissal={!!changed}
    >
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <DialogTitle className="sr-only">{gt`Details and conversations`}</DialogTitle>
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              aria-label={gt`Edit profile`}
              aria-expanded={editIdentity}
              disabled={!allowed || saving}
              className="group flex max-w-full cursor-pointer flex-col items-center gap-1 rounded-xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              onClick={() => setEditIdentity(!editIdentity)}
            >
              <div className="relative">
                <BotAvatar avatar={avatar} size={58} working={working} />
                {allowed && (
                  <span className="absolute -right-1 bottom-0 grid size-5 place-items-center rounded-full border border-border bg-muted text-muted-foreground group-hover:text-foreground">
                    <PencilIcon className="size-3" />
                  </span>
                )}
              </div>
              <span className="max-w-full truncate text-lg font-semibold">
                {title || thread.title}
              </span>
            </button>
            <div className="flex gap-0.5 rounded-full bg-muted/70 p-1">
              {(
                [
                  ["details", gt`Details`],
                  ["skills", gt`Skills`],
                  ...(appsSupported && canManageApps ? [["apps", gt`Apps`] as const] : []),
                  ["memory", gt`Memory`],
                ] as const
              ).map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={panel === key}
                  onClick={() => {
                    setPanel(key);
                    if (key === "memory") void getMemory();
                  }}
                  className="cursor-pointer rounded-full px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground aria-pressed:bg-foreground/10 aria-pressed:text-foreground"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </DialogHeader>
        <DialogPanel>
          {panel === "details" ? (
            <div className="flex flex-col gap-4">
              {editIdentity && (
                <fieldset className="grid gap-2" disabled={!allowed || saving}>
                  <Label htmlFor="edit-bot-name">
                    <T>Name</T>
                  </Label>
                  <Input
                    id="edit-bot-name"
                    value={title}
                    maxLength={80}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <BotAvatarPicker avatar={avatar} setAvatar={setAvatar} />
                </fieldset>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>
                  <T>Chat width</T>
                </Label>
                <div className="min-w-0 max-w-full">
                  <ChatWidthPicker
                    label={gt`Chat width`}
                    value={width}
                    onChange={setWidth}
                    defaultWidth={settings.botChatWidth}
                    onInherit={() => setWidth(null)}
                    disabled={saving || !allowed}
                  />
                </div>
              </div>
              <div className="grid gap-1">
                <div className="flex items-center justify-between gap-1">
                  <Label>
                    <T>Model</T>
                  </Label>
                  <span className="truncate text-xs text-muted-foreground">
                    {provider?.displayName ?? model.instanceId}
                  </span>
                </div>
                <BotModelPicker {...pickProps} active={model} selectModel={setModel} />
              </div>
              <div className="grid gap-1">
                <div className="flex items-center justify-between">
                  <Label>
                    <T>Fallback models</T>
                  </Label>
                  <Button
                    variant="ghost"
                    size="icon-sm-pill"
                    disabled={!unused || backups.length >= 3 || pickProps.saving}
                    aria-label={gt`Add fallback`}
                    onClick={() => {
                      if (unused) setBackups([...backups, unused]);
                    }}
                  >
                    <PlusIcon />
                  </Button>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  <T>Try these models in order if the provider reaches its limit.</T>
                </p>
                {backups.map((item, index) => (
                  <div key={item.instanceId + "-" + item.model} className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <BotModelPicker
                        {...pickProps}
                        active={item}
                        selectModel={(selection) =>
                          setBackups(backups.map((value, i) => (index === i ? selection : value)))
                        }
                      />
                    </div>
                    {index > 0 && (
                      <Button
                        size="icon-sm-pill"
                        variant="ghost"
                        disabled={pickProps.saving}
                        aria-label={gt`Move up`}
                        onClick={() => {
                          const list = [...backups];
                          list.splice(index, 1);
                          list.splice(index - 1, 0, item);
                          setBackups(list);
                        }}
                      >
                        <ArrowUpIcon />
                      </Button>
                    )}
                    <Button
                      size="icon-sm-pill"
                      variant="ghost"
                      disabled={pickProps.saving}
                      aria-label={gt`Remove`}
                      onClick={() => setBackups(backups.filter((_, i) => i !== index))}
                    >
                      <XIcon />
                    </Button>
                  </div>
                ))}
                {duplicate && (
                  <p className="text-xs text-destructive-foreground">
                    <T>Choose different models.</T>
                  </p>
                )}
              </div>
              <BotScopeFields
                environmentId={environmentId}
                primary={primary}
                onPrimary={canMove && !working ? setPrimary : undefined}
                scope={scope}
                onChange={setScope}
                disabled={!allowed || saving}
              />
              <div className="grid gap-1.5">
                <Label htmlFor="edit-bot-role">
                  <T>Instructions (optional)</T>
                </Label>
                <Textarea
                  id="edit-bot-role"
                  disabled={!allowed || saving}
                  rows={2}
                  value={instructions}
                  maxLength={2000}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder={gt`Leave blank for a general-purpose assistant.`}
                />
              </div>
              <div className="divide-y divide-border/60 rounded-2xl bg-muted/40 px-3">
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-center gap-3 py-3 text-sm hover:text-primary"
                  onClick={onSchedule}
                >
                  <CalendarClockIcon className="size-4" />
                  <T>Routines</T>
                  <span className="ms-auto text-xs text-muted-foreground">{count}</span>
                  <ChevronRightIcon className="size-4 text-muted-foreground" />
                </button>
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-center gap-3 py-3 text-start text-sm hover:text-primary disabled:cursor-default disabled:opacity-50"
                  disabled={!allowed || !onFreshStart || !!changed || saving}
                  onClick={() => {
                    onFreshStart?.();
                    onClose();
                  }}
                >
                  <RotateCcwIcon className="size-4 shrink-0" />
                  <span>
                    <T>Start fresh</T>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      <T>Keep the history and saved memories.</T>
                    </span>
                  </span>
                </button>
              </div>
            </div>
          ) : panel === "apps" ? (
            <ConnectedApps environmentId={environmentId} threadId={threadId} />
          ) : panel === "skills" ? (
            <div className="grid min-h-48 content-start gap-3">
              <Input
                aria-label={gt`Search skills`}
                placeholder={gt`Search skills`}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              {matchingSkills.map((skill) => (
                <div key={skill.path} className="grid gap-1 border-b border-border/50 pb-2">
                  <span className="text-sm font-medium">{skill.displayName ?? skill.name}</span>
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    {skill.shortDescription ?? skill.description}
                  </span>
                </div>
              ))}
              {!matchingSkills.length && (
                <p className="text-sm text-muted-foreground">
                  <T>No skills found</T>
                </p>
              )}
            </div>
          ) : (
            <div className="grid min-h-48 content-start gap-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="bot-memory">
                  <T>What I remember</T>
                </Label>
                {memory && (
                  <span className="text-xs text-muted-foreground">
                    {
                      {
                        etch: "Etch",
                        engram: "Engram",
                        "basic-memory": "Basic Memory",
                        off: gt`Off`,
                      }[memory.engine]
                    }
                  </span>
                )}
              </div>
              {!canReadMemory ? (
                gt`Read only`
              ) : loading ? (
                gt`Loading…`
              ) : memory && memory.engine !== "off" ? (
                <>
                  <Textarea
                    id="bot-memory"
                    rows={10}
                    value={memory.text}
                    disabled={saving}
                    maxLength={2800}
                    placeholder={gt`No memories yet`}
                    onChange={(e) => setMemory({ ...memory, text: e.target.value })}
                  />
                  <span className="justify-self-end text-xs tabular-nums text-muted-foreground">
                    {memory.text.length} / 2800
                  </span>
                </>
              ) : null}
            </div>
          )}
          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive-foreground">
              {error}
            </p>
          )}
        </DialogPanel>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            <T>Cancel</T>
          </Button>
          <Button
            disabled={
              !allowed ||
              !changed ||
              !profileUpdate ||
              duplicate ||
              saving ||
              (changedModel && working)
            }
            onClick={() => void save()}
          >
            <T>Save changes</T>
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
