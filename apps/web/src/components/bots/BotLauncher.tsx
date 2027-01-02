import { useAtom, useAtomValue } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  DEFAULT_BOT_APPEARANCE,
  botRuntimeModes,
  DEFAULT_REVIEW_TIME,
  projectBotInput,
  randomBotName,
} from "@t3tools/client-runtime/project-bots";
import { scheduledTaskDefaultModel } from "@t3tools/client-runtime/scheduled-task-model";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  AuthOrchestrationOperateScope,
  DEFAULT_RUNTIME_MODE,
  type EnvironmentId,
  type ModelSelection,
  type BotScope,
  type RuntimeMode,
} from "@t3tools/contracts";
import { useGT, useMessages, T } from "gt-react";
import { AlarmClockIcon, DicesIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { useScratchProject } from "~/hooks/useScratchProject";
import { useEnvironmentSettings } from "~/hooks/useSettings";
import { newThreadId } from "~/lib/utils";
import { providerInstanceEntriesFor } from "~/providerInstances";
import { useProjects, useVisibleThreadShells } from "~/state/entities";
import { useEnvironment } from "~/state/environments";
import { useManagedPolicy } from "~/state/managedPolicy";
import { useEnvironmentQuery } from "~/state/query";
import { providersIgnoringCheckedAtAtom, serverEnvironment } from "~/state/server";
import { useEnvironmentScope } from "~/state/session";
import { threadEnvironment } from "~/state/threads";
import { useOrchestrationCommand } from "~/state/use-orchestration-command";
import { buildThreadRouteParams } from "~/threadRoutes";
import { runtimeModeConfig } from "../chat/runtimeModeConfig";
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
import { Select, SelectTrigger, SelectPopup, SelectItem, SelectValue } from "../ui/select";
import { useSidebarMobile } from "../ui/sidebar";
import { Textarea } from "../ui/textarea";
import { BotScopeFields } from "./BotScopeFields";
import { botDialogTarget } from "./botDialog";
import { BotAvatarPicker, BotModelPicker } from "./BotPickers";

type Project = ReturnType<typeof useProjects>[number];
const projectKey = (project: Project) => `${project.environmentId}:${project.id}`;

export function BotLauncher({
  compact = false,
  selectedProject,
  connected,
  labels,
}: {
  compact?: boolean;
  selectedProject: string | null;
  connected: readonly EnvironmentId[];
  labels: ReadonlyMap<string, string>;
}) {
  const gt = useGT();
  const { scratchEnvironmentId, openScratchProject, scratchWorkspaceRootFor } = useScratchProject();
  const fallback = scratchEnvironmentId(connected[0] ?? null);
  const projects = useProjects().filter(
    (project) => !project.archivedAt && connected.includes(project.environmentId),
  );
  const [target, setTarget] = useAtom(botDialogTarget);
  const preferred =
    projects.find((p) => projectKey(p) === selectedProject) ??
    projects.find((p) => !p.isScratch) ??
    projects[0];
  const current =
    target === "" ? preferred : projects.find((project) => projectKey(project) === target);
  return (
    <>
      <Button
        variant="ghost-muted"
        size={compact ? "icon" : "icon-sm"}
        aria-label={gt`Create bot`}
        title={gt`Create bot`}
        disabled={!preferred && (!fallback || !connected.includes(fallback))}
        onClick={async () => {
          const project = preferred ?? (fallback && (await openScratchProject(fallback)));
          if (project) setTarget(projectKey(project));
        }}
      >
        <PlusIcon />
      </Button>
      {current && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setTarget(null);
          }}
          disablePointerDismissal
        >
          <DialogPopup className="max-w-md">
            <BotForm
              key={current.environmentId}
              project={current}
              onCreated={() => setTarget(null)}
              onCancel={() => setTarget(null)}
              picker={
                <Select
                  value={projectKey(current)}
                  onValueChange={async (value) => {
                    if (value === "scratch") {
                      const project = await openScratchProject(current.environmentId);
                      if (project) setTarget(projectKey(project));
                    } else if (value) setTarget(value);
                  }}
                >
                  <SelectTrigger aria-label={gt`Project`} className="w-full">
                    <SelectValue>{current.isScratch ? gt`No project` : current.title}</SelectValue>
                  </SelectTrigger>
                  <SelectPopup>
                    {projects.map((project) => (
                      <SelectItem key={projectKey(project)} value={projectKey(project)}>
                        {project.isScratch ? gt`No project` : project.title}
                        {connected.length > 1 &&
                          ` · ${labels.get(project.environmentId) ?? project.environmentId}`}
                      </SelectItem>
                    ))}
                    {scratchWorkspaceRootFor(current.environmentId) &&
                      !projects.some(
                        (p) => p.environmentId === current.environmentId && p.isScratch,
                      ) && <SelectItem value="scratch">{gt`No project`}</SelectItem>}
                  </SelectPopup>
                </Select>
              }
            />
          </DialogPopup>
        </Dialog>
      )}
    </>
  );
}

function BotForm({
  project,
  picker,
  onCreated,
  onCancel,
}: {
  project: Project;
  picker: React.ReactNode;
  onCreated: () => void;
  onCancel: () => void;
}) {
  const { environmentId } = project;
  const gt = useGT();
  const m = useMessages();
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const environment = useEnvironment(environmentId);
  const supported = environment?.serverConfig?.environment.capabilities.projectBots === true;
  const allowed = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const settings = useEnvironmentSettings(environmentId);
  const providers = useAtomValue(providersIgnoringCheckedAtAtom(environmentId));
  const managedPolicy = useManagedPolicy(environmentId);
  const tasks = useEnvironmentQuery(
    supported && allowed
      ? serverEnvironment.scheduledTasksLive({ environmentId, input: {} })
      : null,
  );
  const create = useOrchestrationCommand(threadEnvironment.create, { reportFailure: false });
  const threads = useVisibleThreadShells();
  const [title, setTitle] = useState(() => randomBotName(threads));
  const [scope, setScope] = useState<BotScope>({});
  const [avatar, setAvatar] = useState(DEFAULT_BOT_APPEARANCE);
  const [instructions, setInstructions] = useState("");
  const [review, setReview] = useState(DEFAULT_REVIEW_TIME);
  const [selection, select] = useState<{ project: string; model: ModelSelection } | null>(null);
  const [permission, setPermission] = useState<RuntimeMode>(DEFAULT_RUNTIME_MODE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [threadId] = useState(() => newThreadId());
  const entries = providerInstanceEntriesFor(providers, settings, project.id);
  const active =
    selection?.project === projectKey(project)
      ? selection.model
      : scheduledTaskDefaultModel({ settings, providers, managedPolicy }, project);
  const entry = entries.find(
    (item) =>
      item.instanceId === active?.instanceId && item.enabled && item.installed && item.isAvailable,
  );
  const selectModel = (model: ModelSelection) => select({ project: projectKey(project), model });
  const modes = botRuntimeModes(entry?.snapshot.supportedRuntimeModes, managedPolicy);
  const runtimeMode = modes.includes(permission) ? permission : modes.at(-1);
  const input =
    runtimeMode && entry
      ? projectBotInput({
          projectId: project.id,
          threadId,
          title,
          bot: { avatar, scope, instructions, initialReviewTime: review },
          modelSelection: active,
          runtimeMode,
          creationSource: "web",
        })
      : null;
  const submit = async () => {
    if (!input || saving || !allowed || !supported) return;
    setSaving(true);
    const result = await create({ environmentId, input });
    if (result._tag === "Failure") {
      setSaving(false);
      setError(thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt`Could not create bot`);
      return;
    }
    onCreated();
    if (isMobile) setOpenMobile(false);
    await navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(environmentId, threadId)),
    });
  };
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          <T>Create bot</T>
        </DialogTitle>
      </DialogHeader>
      <DialogPanel>
        <fieldset disabled={saving} className="flex flex-col gap-4">
          <BotAvatarPicker avatar={avatar} setAvatar={setAvatar} />
          <div className="grid grid-cols-2 items-end gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="bot-name">
                <T>Name</T>
              </Label>
              <div className="flex items-center gap-1">
                <Input
                  id="bot-name"
                  maxLength={80}
                  placeholder={gt`Bot name`}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <Button
                  type="button"
                  size="icon-sm-pill"
                  variant="ghost"
                  aria-label={gt`Suggest another name`}
                  title={gt`Suggest another name`}
                  onClick={() => setTitle(randomBotName(threads, title))}
                >
                  <DicesIcon />
                </Button>
              </div>
            </div>
            <div className="grid min-w-0 gap-1.5">
              <Label>{gt`Project`}</Label>
              {picker}
            </div>
          </div>
          <BotScopeFields
            environmentId={environmentId}
            primary={project.id}
            scope={scope}
            disabled={!allowed || saving}
            onChange={setScope}
          />
          <div className="grid gap-1.5">
            <Label htmlFor="bot-role">
              <T>Instructions (optional)</T>
            </Label>
            <Textarea
              id="bot-role"
              maxLength={2000}
              rows={2}
              placeholder={gt`Leave blank for a general-purpose assistant.`}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="grid min-w-0 gap-1.5">
              <Label>
                <T>Model</T>
              </Label>
              {active ? (
                <BotModelPicker
                  active={active}
                  environmentId={environmentId}
                  projectId={project.id}
                  saving={saving}
                  selectModel={selectModel}
                />
              ) : (
                <span className="text-xs">
                  <T>No models available</T>
                </span>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label>
                <T>Permissions</T>
              </Label>
              <Select
                value={runtimeMode ?? null}
                onValueChange={(mode) => {
                  if (mode) setPermission(mode);
                }}
              >
                <SelectTrigger size="sm" aria-label={gt`Permissions`}>
                  <SelectValue>
                    {runtimeMode && m(runtimeModeConfig[runtimeMode].label)}
                  </SelectValue>
                </SelectTrigger>
                <SelectPopup>
                  {modes.map((mode) => (
                    <SelectItem key={mode} value={mode}>
                      {m(runtimeModeConfig[mode].label)}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
            <AlarmClockIcon className="size-5 shrink-0 text-primary" />
            <div className="flex-1">
              <Label htmlFor="bot-review">
                <T>Daily memory review</T>
              </Label>
              <p className="mt-1 text-xs text-muted-foreground">
                {tasks.data?.timeZone ?? gt`Server time`}
              </p>
            </div>
            <div className="w-28">
              <Input
                type="time"
                id="bot-review"
                value={review}
                onChange={(e) => setReview(e.target.value)}
              />
            </div>
          </div>
          {(!supported || !allowed || error) && (
            <p role="alert" className="text-sm text-destructive-foreground">
              {!supported
                ? gt`Update this server to create bots.`
                : !allowed
                  ? gt`Read only`
                  : error}
            </p>
          )}
        </fieldset>
      </DialogPanel>
      <DialogFooter>
        <Button variant="outline" disabled={saving} onClick={onCancel}>
          <T>Cancel</T>
        </Button>
        <Button disabled={!allowed || !supported || !input || saving} onClick={() => void submit()}>
          <T>Create bot</T>
        </Button>
      </DialogFooter>
    </>
  );
}
