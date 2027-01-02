import { projectEnvironment } from "../../state/projects.ts";
import { ConnectedApps } from "./ConnectedApps.tsx";
import {
  botWidthOptions,
  getBotChatWidth,
  setBotChatWidth,
} from "@t3tools/client-runtime/chat-width";
import type { ChatWidth } from "@t3tools/contracts/settings";
import { preferencesAtom, savePreferences } from "../../state/preferences.ts";
import type {
  ScopedThreadRef,
  ProjectBot,
  BotScope,
  ModelSelection,
  AgentMemory,
  OrchestrationV2AppThread,
} from "@t3tools/contracts";
import { orchestrationEnvironment } from "../../state/orchestration.ts";
import { svgImageLoaderFor } from "../../ui/RemoteImage.tsx";
import { ThreadId, DEFAULT_RUNTIME_MODE } from "@t3tools/contracts";
import {
  BOT_INKS,
  BOT_INK_LABELS,
  BOT_FINISHES,
  BOT_FINISH_LABELS,
  BOT_COLORS,
  BOT_COLOR_LABELS,
  BOT_SHAPES,
  BOT_SHAPE_LABELS,
  DEFAULT_BOT_APPEARANCE,
  botIconXml,
  botRuntimeModes,
  DEFAULT_REVIEW_TIME,
  projectBotInput,
  randomBotName,
  setBotBrief,
  toggleBotProject,
  botScopeForProject,
  botProfileDraft,
  botWorkspaceLines,
  botProfileUpdate,
  botModelChoices,
} from "@t3tools/client-runtime/project-bots";
import { randomUUID } from "../../platform/native.ts";
import {
  environmentThreadShells,
  threadEnvironment,
  environmentThreadDetails,
} from "../../state/threads.ts";
import { useAtomValue } from "@effect/atom-react";
import { managedCapabilityDenial } from "@t3tools/client-runtime/contract-labels";
import {
  DEFAULT_WEBHOOK_PROMPT,
  emptyWebhookFilterDraft,
  parseMaxDeliveryAge,
  parseWebhookFilterDrafts,
  removeWebhookFilterDraft,
  WEBHOOK_FILTER_OPS,
  webhookFilterDraftsChanged,
  type WebhookFilterDraft,
  cannotInheritWebhookSettings,
} from "@t3tools/client-runtime/scheduled-task-webhook";
import { nextLocalHour } from "@t3tools/client-runtime/scheduled-task-time-zone";
import { weekdayShortLabel } from "@t3tools/client-runtime/weekday-label";
import { scheduledTaskDefaultModel } from "@t3tools/client-runtime/scheduled-task-model";
import {
  SCHEDULED_TASK_TEMPLATES,
  type ScheduledTaskTemplate,
} from "@t3tools/client-runtime/scheduled-task-templates";
import { scheduledTaskWorktreeBaseRef } from "@t3tools/client-runtime/scheduled-task-worktree";
import {
  SCHEDULED_TASK_SEND_MODE_COPY,
  SCHEDULED_TASK_SEND_MODES,
} from "@t3tools/client-runtime/scheduled-task-send-mode";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import {
  isAtomCommandInterrupted,
  runAtomCommand,
  atomCommandFailureMessage,
  type AtomCommandResult,
} from "@t3tools/client-runtime/state/runtime";
import { webhookAddress } from "@t3tools/client-runtime/webhook-address";
import {
  AuthOrchestrationOperateScope,
  clampManagedRuntimeMode,
  DEFAULT_PROVIDER_INTERACTION_MODE,
  managedRuntimeModeDenial,
  MAX_WEBHOOK_DELIVERY_AGE_MINUTES,
  MAX_WEBHOOK_FILTERS,
  ProjectId,
  resolveProjectProviderInstanceEnabled,
  resolveReportedProviderEnabled,
  trimAsciiWhitespace,
  type EnvironmentId,
  type ScheduledTask,
  type ScheduledTaskThreadMode,
  type ScheduledTaskUpsertInput,
} from "@t3tools/contracts";
import { resolvePastedPath } from "@t3tools/shared/path";
import * as Cause from "effect/Cause";
import { AsyncResult } from "effect/reactivity";
import { msg } from "gt-i18n";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigation, useRoute } from "nitro-ui-navigation";
import type { StackNavigationProp } from "nitro-ui-navigation";
import { Image, Text, TextInput, View } from "nitro-ui-renderer";

import { m as mNow, type MessageResolver, useLocale, useMessages } from "../../i18n/messages.ts";
import type { SettingsRoutes } from "../../routes.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { environmentSession, serverEnvironment, useEnvironmentScope } from "../../state/server.ts";
import { environmentProjects } from "../../state/threads.ts";
import { Button } from "../../ui/Button.tsx";
import { GroupedSection } from "../../ui/Grouped.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { MenuOverlay } from "../../ui/MenuButton.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { SegmentedControl } from "../../ui/SegmentedControl.tsx";
import { useTheme } from "../../ui/theme.ts";
import { copyText, pickDate, showAlert } from "../../ui/uikit.ts";
import { openModelPickerForDraft, RUNTIME_MODE_CHOICES } from "../modelPicker/ModelPicker.tsx";
import { buildModelOptions, findModelOption } from "../modelPicker/modelOptions.ts";
import { ActionRow, Note, SettingsPage, Switch, TextBlock } from "./controls.tsx";
import { EllipsisMenu } from "./EllipsisMenu.tsx";
import { type SettingsTarget, settingsTargetsAtom } from "./EnvironmentPicker.tsx";
import {
  changeDraftProject,
  createDraft,
  editDraft,
  readScheduledTaskEditorSession,
  rebaseScheduledTaskEditorSession,
  resolveWorktreeBranchLabel,
  scheduledTaskEditorAtom,
  setScheduledTaskEditorSession,
  unbindDraftFromThread,
  updateScheduledTaskEditorDraft,
  withImplicitFastModeSelection,
  type ScheduledTaskDraft,
} from "./scheduledTaskDraft.ts";
import {
  DAYS,
  describeSchedule,
  formatNextScheduledTaskRun,
  formatRunAtDate,
  formatRunAtTime,
  parseIntervalMinutes,
  scheduleDraftForTask,
  scheduleFromDraft,
  type ScheduleDraft,
  toggleWeekday,
} from "./scheduledTaskForm.ts";
import {
  useScheduledTaskBranches,
  useScheduledTaskDestinationLabel,
  useScheduledTaskThread,
} from "./ScheduledTaskPickers.tsx";

type Navigation = StackNavigationProp<SettingsRoutes>;

const THREAD_MODE_LABELS: Record<ScheduledTaskThreadMode, string> = {
  new_thread: msg("New thread each run"),
  continue: msg("Continue one thread"),
  fresh_session: msg("Fresh session in one thread"),
};

const tasksAtom = (environmentId: EnvironmentId) =>
  serverEnvironment.scheduledTasksLive({ environmentId, input: {} });

/** apps/mobile's failure alert: interrupted commands stay quiet. */
function alertFailure(title: string, result: AtomCommandResult<unknown, unknown>): void {
  if (result._tag === "Failure" && !isAtomCommandInterrupted(result)) {
    void showAlert(title, atomCommandFailureMessage(result, mNow));
  }
}

export function ScheduledTasksScreen() {
  const m = useMessages();
  const targets = useAtomValue(settingsTargetsAtom);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <SettingsPage lazy>
      {targets.length === 0 ? (
        <Note>{m(msg("Connect an environment to view and create scheduled tasks."))}</Note>
      ) : null}
      {targets.map((target) => (
        <Fragment key={target.environmentId}>
          <EnvironmentTasks target={target} now={now} />
          <EnvironmentTaskTemplates target={target} />
        </Fragment>
      ))}
    </SettingsPage>
  );
}

function taskSummary(
  task: ScheduledTask,
  timeZone: string | undefined,
  now: number,
  resolve: MessageResolver,
  locale: string,
): string {
  const schedule = describeSchedule(task, timeZone, resolve, locale);
  if (!task.enabled) return resolve(msg`${{ schedule }} · Paused`);
  return task.nextRunAt
    ? resolve(
        msg`${{ schedule }} · ${{ nextRun: formatNextScheduledTaskRun(task.nextRunAt, now, resolve) }}`,
      )
    : schedule;
}

function EnvironmentTasks(props: { readonly target: SettingsTarget; readonly now: number }) {
  const m = useMessages();
  const locale = useLocale();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const environmentId = props.target.environmentId;
  const result = useAtomValue(tasksAtom(environmentId));
  const canOperate = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const data = AsyncResult.getOrElse(result, () => null);
  const tasks = data?.tasks ?? [];
  const status =
    result._tag === "Failure"
      ? Cause.hasInterruptsOnly(result.cause)
        ? m(msg("The connection dropped before the tasks loaded."))
        : m(msg("Could not load scheduled tasks."))
      : data === null
        ? m(msg("Loading tasks…"))
        : tasks.length === 0
          ? m(msg("No scheduled tasks yet."))
          : null;

  const act = async (task: ScheduledTask, action: "run" | "toggle" | "delete") => {
    const input = { id: task.id };
    const outcome =
      action === "run"
        ? await runAtomCommand(appAtomRegistry, serverEnvironment.runScheduledTaskNow, {
            environmentId,
            input,
          })
        : action === "toggle"
          ? await runAtomCommand(appAtomRegistry, serverEnvironment.setScheduledTaskEnabled, {
              environmentId,
              input: { ...input, enabled: !task.enabled },
            })
          : await runAtomCommand(appAtomRegistry, serverEnvironment.deleteScheduledTask, {
              environmentId,
              input,
            });
    alertFailure(
      action === "run"
        ? m(msg("Could not run task"))
        : action === "toggle"
          ? m(msg("Could not update task"))
          : m(msg("Could not delete task")),
      outcome,
    );
  };
  const edit = (task: ScheduledTask) =>
    navigation.push("ScheduledTask", { environmentId, taskId: task.id });

  return (
    <GroupedSection title={props.target.label}>
      {status === null ? null : (
        <TextBlock
          key="status"
          lines={[status]}
          {...(result._tag === "Failure" ? { tone: "danger" as const } : {})}
        />
      )}
      {tasks.map((task) => (
        <View
          key={task.id}
          layout={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 4,
            paddingLeft: 18,
            paddingRight: 10,
            paddingTop: 12,
            paddingBottom: 12,
          }}
        >
          <Pressable onPress={() => edit(task)} layout={{ flex: 1, gap: 4 }}>
            <Text fontSize={17} color={theme.foreground} numberOfLines={1} iosRenderer="label">
              {task.title}
            </Text>
            <Text fontSize={14} color={theme.secondary} numberOfLines={2}>
              {taskSummary(task, data?.timeZone, props.now, m, locale)}
            </Text>
            {task.blockedByPolicy ? (
              <Text fontSize={14} color={theme.secondary} numberOfLines={2}>
                {task.blockedByPolicy}
              </Text>
            ) : null}
            {task.lastRunError ? (
              <Text fontSize={14} color={theme.danger} numberOfLines={2}>
                {m(msg`Last run failed: ${{ error: task.lastRunError }}`)}
              </Text>
            ) : null}
          </Pressable>
          <EllipsisMenu
            accessibilityTitle={m(msg`Actions for ${{ title: task.title }}`)}
            items={[
              { id: "edit", title: m(msg("Edit")) },
              {
                id: "toggle",
                title: task.enabled ? m(msg("Pause")) : m(msg("Resume")),
                disabled: !canOperate,
              },
              ...(task.schedule.type === "webhook"
                ? []
                : [{ id: "run", title: m(msg("Run now")), disabled: !canOperate }]),
              { id: "delete", title: m(msg("Delete")), destructive: true, disabled: !canOperate },
            ]}
            onSelect={(id) => {
              if (id === "edit") edit(task);
              else if (id === "delete") {
                void showAlert(m(msg("Delete task?")), task.title, [
                  { title: m(msg("Cancel")), style: "cancel" },
                  { title: m(msg("Delete")), style: "destructive" },
                ]).then((choice) => {
                  if (choice === 1) void act(task, "delete");
                });
              } else if (id === "toggle" || id === "run") void act(task, id);
            }}
          />
        </View>
      ))}
      {canOperate && props.target.serverConfig.environment.capabilities.projectBots ? (
        <ActionRow
          key="bot"
          icon="plus"
          title={m(msg("Create bot"))}
          onPress={() =>
            navigation.push("ScheduledTask", { environmentId, taskId: null, createBot: true })
          }
        />
      ) : null}
      {canOperate ? (
        <ActionRow
          key="new"
          icon="plus"
          title={m(msg("New scheduled task"))}
          onPress={() => navigation.push("ScheduledTask", { environmentId, taskId: null })}
        />
      ) : null}
    </GroupedSection>
  );
}

/** Starting points while an environment has no tasks; each opens the editor prefilled. */
function EnvironmentTaskTemplates(props: { readonly target: SettingsTarget }) {
  const m = useMessages();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const environmentId = props.target.environmentId;
  const data = AsyncResult.getOrElse(useAtomValue(tasksAtom(environmentId)), () => null);
  const canOperate = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  if (data === null || data.tasks.length > 0 || !canOperate) return null;
  return (
    <GroupedSection title={m(msg("Start from an example"))}>
      {SCHEDULED_TASK_TEMPLATES.map((template) => (
        <View
          key={template.id}
          layout={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingLeft: 18,
            paddingRight: 10,
            paddingTop: 12,
            paddingBottom: 12,
          }}
        >
          <View layout={{ flex: 1, gap: 4 }}>
            <Text fontSize={17} color={theme.foreground} numberOfLines={1}>
              {m(template.title)}
            </Text>
            <Text fontSize={14} color={theme.secondary} numberOfLines={2}>
              {m(template.description)}
            </Text>
            <Text fontSize={14} color={theme.secondary} numberOfLines={1}>
              {m(template.badge)}
            </Text>
          </View>
          <Button
            label={m(msg("Use template"))}
            tone="text"
            compact
            onPress={() =>
              navigation.push("ScheduledTask", {
                environmentId,
                taskId: null,
                templateId: template.id,
              })
            }
          />
        </View>
      ))}
    </GroupedSection>
  );
}

export function ScheduledTaskScreen() {
  const m = useMessages();
  const { environmentId, taskId, templateId, createBot } = useRoute()
    .params as SettingsRoutes["ScheduledTask"];
  const result = useAtomValue(tasksAtom(environmentId));
  const data = AsyncResult.getOrElse(result, () => null);
  if (data === null) {
    return (
      <SettingsPage lazy>
        <Note>
          {result._tag === "Failure"
            ? m(msg("Could not load scheduled tasks."))
            : m(msg("Loading tasks…"))}
        </Note>
      </SettingsPage>
    );
  }
  const task = taskId === null ? null : (data.tasks.find((entry) => entry.id === taskId) ?? null);
  if (taskId !== null && task === null) {
    return (
      <SettingsPage lazy>
        <Note tone="danger">{m(msg("This task no longer exists."))}</Note>
      </SettingsPage>
    );
  }
  // Keyed by id, not updatedAt: a rotated URL or a toggle elsewhere must not wipe the draft.
  return (
    <ScheduledTaskEditor
      key={`${environmentId}:${task?.id ?? templateId ?? "new"}`}
      createBot={createBot === true && task === null}
      initialEnvironmentId={environmentId}
      task={task}
      template={
        task === null
          ? SCHEDULED_TASK_TEMPLATES.find((template) => template.id === templateId)
          : undefined
      }
    />
  );
}

/** apps/mobile's FormField: a caption over an input inside a grouped card. */
function FormField(props: {
  readonly label: string;
  readonly defaultValue: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly multiline?: boolean;
}) {
  const theme = useTheme();
  return (
    <View layout={{ gap: 6, paddingLeft: 18, paddingRight: 18, paddingTop: 12, paddingBottom: 12 }}>
      <Text fontSize={14} color={theme.secondary}>
        {props.label}
      </Text>
      <TextInput
        defaultValue={props.defaultValue}
        placeholder={props.placeholder ?? ""}
        multiline={props.multiline === true}
        onTextChanged={(change) => props.onChange(change.text)}
        onBeforeTextChange={(edit) => (props.disabled === true ? edit.text : edit.proposedText)}
        layout={props.multiline === true ? { minHeight: 96 } : { minHeight: 32 }}
      />
    </View>
  );
}

/** A label, its value, and a chevron; tapping opens a picker or a menu laid over it. */
function ValueRow(props: {
  readonly label: string;
  readonly value: string;
  readonly chevron: "down" | "right";
  readonly valueIcon?: ReactNode;
  readonly onPress?: () => void;
  readonly menu?: ReactNode;
  readonly disabled?: boolean;
}) {
  const theme = useTheme();
  const disabled = props.disabled === true;
  const content = (
    <View
      layout={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 52,
        paddingLeft: 18,
        paddingRight: 18,
      }}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <Text fontSize={17} color={theme.foreground}>
        {props.label}
      </Text>
      {props.valueIcon}
      <Text
        fontSize={15}
        color={theme.secondary}
        numberOfLines={1}
        iosRenderer="label"
        textAlign="end"
        layout={{ flex: 1 }}
      >
        {props.value}
      </Text>
      <Icon
        name={props.chevron === "down" ? "chevron.down" : "chevron.right"}
        size={14}
        color={theme.tertiary}
      />
      {disabled ? null : props.menu}
    </View>
  );
  return props.onPress === undefined || disabled ? (
    content
  ) : (
    <Pressable onPress={props.onPress}>{content}</Pressable>
  );
}

function Caption(props: { readonly children: string; readonly tone?: "danger" }) {
  const theme = useTheme();
  return (
    <Text
      fontSize={14}
      color={props.tone === "danger" ? theme.danger : theme.secondary}
      numberOfLines={0}
      layout={{ paddingLeft: 18, paddingRight: 18, paddingBottom: 12 }}
    >
      {props.children}
    </Text>
  );
}

function defaultProjectForEnvironment(
  allProjects: ReadonlyArray<EnvironmentProject>,
  environmentId: EnvironmentId,
) {
  const envProjects = allProjects.filter(
    (project) => project.environmentId === environmentId && project.archivedAt == null,
  );
  return envProjects.find((project) => project.pinnedAt != null) ?? envProjects[0] ?? null;
}

/** A new task's draft, prefilled from an example when one was picked. */
function newTaskDraft(
  project: EnvironmentProject | null,
  config: Parameters<typeof scheduledTaskDefaultModel>[0],
  template: ScheduledTaskTemplate | undefined,
  resolve: MessageResolver,
  asBot: boolean,
): ScheduledTaskDraft {
  const draft = createDraft(project?.id ?? null, scheduledTaskDefaultModel(config, project));
  if (asBot) return { ...draft, runtimeMode: DEFAULT_RUNTIME_MODE };
  return template === undefined
    ? draft
    : {
        ...draft,
        title: resolve(template.title),
        // English on purpose: the prompt is sent to the agent.
        prompt: template.description,
        schedule: scheduleDraftForTask(template),
      };
}

function ScheduledTaskEditor(props: {
  readonly createBot: boolean;
  readonly initialEnvironmentId: EnvironmentId;
  readonly task: ScheduledTask | null;
  readonly template?: ScheduledTaskTemplate | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const targets = useAtomValue(settingsTargetsAtom);
  const allProjects = useAtomValue(environmentProjects.projectsAtom);
  const sessionKey = `${props.initialEnvironmentId}:${props.task?.id ?? props.template?.id ?? "new"}`;

  // Initialize the shared editor session once per task so sub-pickers (branch, thread, model)
  // read and update the same draft across navigation pushes. A live update of the task is merged
  // into the open draft instead of replacing it.
  const session = useAtomValue(scheduledTaskEditorAtom);
  useEffect(() => {
    const existing = readScheduledTaskEditorSession();
    if (existing !== null && existing.key === sessionKey) {
      if (props.task !== null && existing.draft.task !== props.task) {
        setScheduledTaskEditorSession(rebaseScheduledTaskEditorSession(existing, props.task));
      }
      return;
    }
    const config = appAtomRegistry.get(
      serverEnvironment.configValueAtom(props.initialEnvironmentId),
    );
    const initial =
      props.task !== null
        ? editDraft(props.task)
        : newTaskDraft(
            defaultProjectForEnvironment(
              appAtomRegistry.get(environmentProjects.projectsAtom),
              props.initialEnvironmentId,
            ),
            config,
            props.template,
            mNow,
            props.createBot,
          );
    const initialDraft =
      props.createBot && !initial.title
        ? {
            ...initial,
            title: randomBotName(
              appAtomRegistry.get(environmentThreadShells.visibleThreadShellsAtom),
            ),
          }
        : initial;
    setScheduledTaskEditorSession({
      key: sessionKey,
      environmentId: props.initialEnvironmentId,
      draft: initialDraft,
      base: initialDraft,
    });
  }, [props.initialEnvironmentId, props.task, props.template, props.createBot, sessionKey]);
  useEffect(
    () => () => {
      if (readScheduledTaskEditorSession()?.key === sessionKey) {
        setScheduledTaskEditorSession(null);
      }
    },
    [sessionKey],
  );

  const activeSession = session !== null && session.key === sessionKey ? session : null;
  const environmentId = activeSession?.environmentId ?? props.initialEnvironmentId;
  const config = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const fallbackProject = defaultProjectForEnvironment(allProjects, environmentId);
  const draft: ScheduledTaskDraft =
    activeSession?.draft ??
    (props.task !== null
      ? editDraft(props.task)
      : newTaskDraft(fallbackProject, config, props.template, m, props.createBot));

  // Inputs are uncontrolled: one remounts when its untouched field takes a value saved elsewhere.
  const base = activeSession?.base ?? draft;
  const task = props.task;
  const canOperate = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const environmentUnavailable = !targets.some((target) => target.environmentId === environmentId);
  const canMoveDraft = targets.length > (environmentUnavailable ? 0 : 1);
  const environmentLabel =
    targets.find((target) => target.environmentId === environmentId)?.label ?? environmentId;

  // Pinned first. The chosen project stays listed after it is archived.
  const projects = allProjects
    .filter(
      (project) =>
        project.environmentId === environmentId &&
        (project.archivedAt == null ||
          project.id === draft.projectId ||
          project.id === draft.task?.projectId),
    )
    .sort((left, right) => Number(right.pinnedAt != null) - Number(left.pinnedAt != null));

  const selectedProject = projects.find((project) => project.id === draft.projectId) ?? null;

  const automaticBaseRef = draft.workspace === "worktree" && !trimAsciiWhitespace(draft.baseRef);
  const automaticBaseRefCwd = automaticBaseRef ? (selectedProject?.workspaceRoot ?? null) : null;
  const automaticBaseRefs = useScheduledTaskBranches(environmentId, automaticBaseRefCwd, "");
  const worktreeBaseRef = scheduledTaskWorktreeBaseRef(draft.baseRef, automaticBaseRefs.branches);
  const automaticBaseRefLoading =
    automaticBaseRefCwd !== null && !automaticBaseRefs.loaded && automaticBaseRefs.error === null;

  const deliveryLabel = m(msg({ context: "how a scheduled task sends its prompt" })`Delivery`);
  const deliveryMode = m(SCHEDULED_TASK_SEND_MODE_COPY[draft.sendMode].label);
  const destinationLabel = useScheduledTaskDestinationLabel(environmentId, draft.threadId);
  const boundThread = useScheduledTaskThread(environmentId, draft.threadId);
  // Bound runs use the thread's current model, so the locked row shows that one.
  const shownSelection =
    draft.threadId === null ? draft.modelSelection : (boundThread?.modelSelection ?? null);
  const modelOptions = buildModelOptions(config, shownSelection, draft.projectId);
  const modelLabel = shownSelection?.orchestration
    ? m(msg("Agent orchestration"))
    : (findModelOption(config, modelOptions, shownSelection)?.label ??
      shownSelection?.model ??
      (modelOptions.length > 0 ? m(msg("Choose model")) : m(msg("No models available"))));

  const asBot = props.createBot;
  const botModes = botRuntimeModes(
    config?.providers.find((provider) => provider.instanceId === shownSelection?.instanceId)
      ?.supportedRuntimeModes,
    config?.managedPolicy,
  );
  const allowedRuntimeModes = asBot
    ? RUNTIME_MODE_CHOICES.filter((choice) => botModes.includes(choice.mode))
    : RUNTIME_MODE_CHOICES.filter(
        (choice) =>
          managedRuntimeModeDenial(config?.managedPolicy, choice.mode) === undefined ||
          choice.mode === draft.runtimeMode,
      );
  const effectiveRuntimeMode = asBot
    ? botModes.includes(draft.runtimeMode)
      ? draft.runtimeMode
      : (botModes.at(-1) ?? draft.runtimeMode)
    : (clampManagedRuntimeMode(config?.managedPolicy, draft.runtimeMode) ?? draft.runtimeMode);
  const runtimeModeLabel =
    RUNTIME_MODE_CHOICES.find((choice) => choice.mode === effectiveRuntimeMode)?.label ??
    effectiveRuntimeMode;

  // Bumped when the form replaces text programmatically (e.g. webhook prompt or project switch).
  const [promptRevision, setPromptRevision] = useState(0);
  const [checkoutPathRevision, setCheckoutPathRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const submissionPending = useRef(false);

  const disabled = !canOperate || saving || environmentUnavailable;
  const webhookDenial = managedCapabilityDenial(config?.managedPolicy, "webhookTasks", m);
  const [scope, setScope] = useState<BotScope>({});
  const [reviewTime, setReviewTime] = useState(DEFAULT_REVIEW_TIME);
  const [avatar, setAvatar] = useState(DEFAULT_BOT_APPEARANCE);
  const offersBots = task === null && config?.environment.capabilities.projectBots === true;
  const offersOnce =
    config?.environment.capabilities.oneTimeSchedules === true || task?.schedule.type === "once";
  const offersThreadModes = config?.environment.capabilities.scheduledTaskThreadModes === true;
  const offersGateScripts = config?.environment.capabilities.scheduledTaskGateScripts === true;

  const updateDraft = (update: (current: ScheduledTaskDraft) => ScheduledTaskDraft) =>
    updateScheduledTaskEditorDraft(update);
  const updateSchedule = (patch: Partial<ScheduleDraft>) =>
    updateDraft((current) => ({ ...current, schedule: { ...current.schedule, ...patch } }));

  const switchEnvironment = (nextEnvironmentId: EnvironmentId) => {
    if (task !== null || nextEnvironmentId === environmentId) return;
    const nextConfig = appAtomRegistry.get(serverEnvironment.configValueAtom(nextEnvironmentId));
    const nextProject = defaultProjectForEnvironment(allProjects, nextEnvironmentId);
    const nextModel = scheduledTaskDefaultModel(nextConfig, nextProject);
    const nextDraft = {
      ...draft,
      projectId: nextProject?.id ?? null,
      threadId: null,
      modelSelection: nextModel,
      modelSelectionIsExplicit: false,
      baseRef: "",
      checkoutPath: "",
    };
    setScheduledTaskEditorSession({
      key: sessionKey,
      environmentId: nextEnvironmentId,
      draft: nextDraft,
      base: nextDraft,
    });
    setCheckoutPathRevision((revision) => revision + 1);
  };

  const save = async () => {
    const currentSession = readScheduledTaskEditorSession();
    const currentDraft = currentSession?.key === sessionKey ? currentSession.draft : draft;
    const currentEnvId =
      currentSession?.key === sessionKey ? currentSession.environmentId : environmentId;
    // A thread bound elsewhere during the edit is not the user's to drop.
    const savedThreadId =
      currentSession?.key === sessionKey ? currentSession.base.threadId : (task?.threadId ?? null);
    if (
      !canOperate ||
      (asBot && (!offersBots || botModes.length === 0)) ||
      submissionPending.current ||
      saving ||
      environmentUnavailable ||
      (!asBot && automaticBaseRefLoading)
    )
      return;
    if (asBot) {
      const primary = currentDraft.projectId;
      const input =
        primary &&
        projectBotInput({
          threadId: ThreadId.make(randomUUID()),
          projectId: primary,
          title: currentDraft.title,
          modelSelection: currentDraft.modelSelection,
          bot: { avatar, scope, instructions: currentDraft.prompt, initialReviewTime: reviewTime },
          creationSource: "mobile",
          runtimeMode: effectiveRuntimeMode,
        });
      if (!input) {
        void showAlert(
          m(msg("Could not create bot")),
          m(msg("Choose a project and model, enter a name, and use HH:mm for the review.")),
        );
        return;
      }
      submissionPending.current = true;
      setSaving(true);
      const result = await runAtomCommand(
        appAtomRegistry,
        threadEnvironment.create,
        { environmentId: currentEnvId, input },
        { reportFailure: false },
      );
      setSaving(false);
      if (result._tag === "Failure") {
        submissionPending.current = false;
        alertFailure(m(msg("Could not create bot")), result);
        return;
      }
      navigation.goBack();
      return;
    }
    const sendWebhookSettings = cannotInheritWebhookSettings(
      (currentSession?.key === sessionKey ? currentSession.base : currentDraft).schedule.mode,
      task?.schedule.type,
    );
    // Preserve signatures edited on other clients by sending the task's current value.
    const planned = scheduleFromDraft(
      currentDraft.schedule.mode === "webhook" && task?.schedule.type === "webhook"
        ? { ...currentDraft.schedule, signature: task.schedule.signature }
        : currentDraft.schedule,
      sendWebhookSettings,
    );
    if (
      currentDraft.schedule.mode === "webhook" &&
      parseMaxDeliveryAge(currentDraft.schedule.maxDeliveryAgeMinutes) === undefined
    ) {
      void showAlert(
        m(msg("Invalid age limit")),
        m(
          msg`Enter whole minutes from 1 to ${{ max: MAX_WEBHOOK_DELIVERY_AGE_MINUTES }}, or leave it blank.`,
        ),
      );
      return;
    }
    if (currentDraft.schedule.mode === "once" && !offersOnce) {
      void showAlert(
        m(msg("Once is not available here")),
        m(
          msg`This environment runs an older ${{ product: "AXCode" }}. Update it to schedule a one-time task, or pick another schedule.`,
        ),
      );
      return;
    }
    if (
      currentDraft.schedule.mode === "webhook" &&
      (sendWebhookSettings ||
        webhookFilterDraftsChanged(
          currentDraft.schedule.savedFilters,
          currentDraft.schedule.filters,
        ))
    ) {
      const parsedFilters = parseWebhookFilterDrafts(currentDraft.schedule.filters, m);
      if ("error" in parsedFilters) {
        void showAlert(m(msg("Invalid filter")), parsedFilters.error);
        return;
      }
    }
    if (currentDraft.schedule.mode === "webhook" && planned === null) {
      void showAlert(
        m(msg("Invalid webhook settings")),
        m(
          msg(
            "Each dedupe key must contain a valid request placeholder. The coalesce window must be whole seconds from 10 to 3600, or blank.",
          ),
        ),
      );
      return;
    }
    if (
      !currentDraft.title.trim() ||
      !currentDraft.prompt.trim() ||
      currentDraft.projectId === null ||
      !currentDraft.modelSelection ||
      !planned ||
      (currentDraft.workspace === "existing_worktree" && !currentDraft.checkoutPath.trim())
    ) {
      void showAlert(
        m(msg("Incomplete task")),
        m(msg("Add a name, prompt, project, model, valid schedule, and checkout path if needed.")),
      );
      return;
    }
    if (!projects.some((project) => project.id === currentDraft.projectId)) {
      void showAlert(
        m(msg("Project unavailable")),
        m(msg("Choose a project in this environment.")),
      );
      return;
    }
    const input: ScheduledTaskUpsertInput = {
      ...(task === null ? {} : { id: task.id, requireExisting: true }),
      title: currentDraft.title.trim(),
      prompt: currentDraft.prompt.trim(),
      enabled: currentDraft.enabled,
      schedule: planned,
      projectId: ProjectId.make(currentDraft.projectId),
      modelSelection: withImplicitFastModeSelection(
        currentDraft.modelSelection,
        config?.providers ?? [],
      ),
      threadId: currentDraft.threadId,
      ...(currentDraft.threadId === null && savedThreadId !== null ? { unbindThread: true } : {}),
      ...(offersThreadModes ? { threadMode: currentDraft.threadMode } : {}),
      // Only an edited mode is sent, so a stale form keeps a mode changed elsewhere.
      ...(currentDraft.sendMode === (task?.sendMode ?? "queue")
        ? {}
        : { sendMode: currentDraft.sendMode }),
      workspaceStrategy:
        currentDraft.workspace === "root"
          ? { type: "root" }
          : currentDraft.workspace === "existing_worktree"
            ? { type: "existing_worktree", worktreePath: currentDraft.checkoutPath.trim() }
            : {
                type: "worktree",
                baseRef: worktreeBaseRef,
                startFromOrigin: currentDraft.startFromOrigin,
              },
      runtimeMode:
        clampManagedRuntimeMode(config?.managedPolicy, currentDraft.runtimeMode) ??
        currentDraft.runtimeMode,
      interactionMode: task?.interactionMode ?? DEFAULT_PROVIDER_INTERACTION_MODE,
      ...(offersGateScripts ? { gateScript: currentDraft.gateScript.trim() || null } : {}),
      creationSource: task?.creationSource ?? "mobile",
    };
    submissionPending.current = true;
    setSaving(true);
    const result = await runAtomCommand(
      appAtomRegistry,
      serverEnvironment.upsertScheduledTask,
      { environmentId: currentEnvId, input },
      { reportFailure: false },
    );
    setSaving(false);
    if (result._tag === "Failure") {
      submissionPending.current = false;
      alertFailure(m(msg("Could not save task")), result);
      return;
    }
    navigation.goBack();
  };

  const scheduleOptions = [
    { value: "fixed_time" as const, label: m(msg("At a time")) },
    // Older servers reject one-time schedules on save.
    ...(offersOnce || draft.schedule.mode === "once"
      ? [
          {
            value: "once" as const,
            label: m(msg({ context: "one-time schedule option" })`Once`),
          },
        ]
      : []),
    { value: "interval" as const, label: m(msg("Interval")) },
    ...(webhookDenial === undefined || draft.schedule.mode === "webhook"
      ? [{ value: "webhook" as const, label: m(msg("On webhook")) }]
      : []),
  ];
  const runAt = new Date(draft.schedule.runAt);
  const intervalValid = parseIntervalMinutes(draft.schedule.intervalMinutes) >= 1;
  const destinationFooter =
    draft.threadMode === "new_thread"
      ? m(msg("Each run starts a new thread."))
      : draft.threadMode === "continue"
        ? draft.threadId === null
          ? m(
              msg(
                "Runs continue one conversation. The first run starts the thread. Deleting it also deletes this task.",
              ),
            )
          : m(msg("Runs continue one conversation. Deleting it also deletes this task."))
        : draft.threadId === null
          ? m(
              msg(
                "Runs share one thread, each in a fresh session without earlier runs' context. The first run starts the thread. Deleting it also deletes this task.",
              ),
            )
          : m(
              msg(
                "Runs share one thread, each in a fresh session without earlier runs' context. Deleting it also deletes this task.",
              ),
            );

  return (
    <SettingsPage lazy>
      {canOperate ? null : (
        <Note>{m(msg("This connection can view scheduled tasks but can't change them."))}</Note>
      )}
      {environmentUnavailable ? (
        <Note tone="danger">
          {m(msg("This environment is disconnected. Reconnect before saving."))}
        </Note>
      ) : null}
      {canMoveDraft || task !== null ? (
        <GroupedSection>
          <ValueRow
            label={m(msg("Runs on"))}
            value={environmentLabel}
            chevron="down"
            disabled={task !== null || saving || !canMoveDraft}
            menu={
              task !== null || !canMoveDraft ? undefined : (
                <MenuOverlay
                  items={targets.map((target) => ({
                    id: target.environmentId,
                    title: target.label,
                    group: "env",
                    on: target.environmentId === environmentId,
                  }))}
                  onSelect={(id) => {
                    const target = targets.find((entry) => entry.environmentId === id);
                    if (target) switchEnvironment(target.environmentId);
                  }}
                />
              )
            }
          />
        </GroupedSection>
      ) : null}
      <GroupedSection
        title={
          asBot ? m(msg("Bot")) : m(msg({ context: "section heading for a scheduled task" })`Task`)
        }
      >
        <FormField
          key={`title:${base.title}:${!!scope.chiefOfStaff}`}
          label={m(msg("Name"))}
          placeholder={asBot ? m(msg("Bot name")) : m(msg("Check for issues"))}
          defaultValue={draft.title}
          disabled={disabled}
          onChange={(title) => updateDraft((current) => ({ ...current, title }))}
        />
        <FormField
          key={`prompt:${promptRevision}:${base.prompt}`}
          label={asBot ? m(msg("Instructions (optional)")) : m(msg("Prompt"))}
          placeholder={
            asBot
              ? m(msg("Leave blank for a general-purpose assistant."))
              : m(msg("What should the agent do each time?"))
          }
          defaultValue={draft.prompt}
          disabled={disabled}
          multiline
          onChange={(prompt) => updateDraft((current) => ({ ...current, prompt }))}
        />
      </GroupedSection>
      {asBot && config?.environment.capabilities.botScopes && (
        <GroupedSection title={m(msg("Additional projects"))}>
          <BotAssignments
            primary={draft.projectId}
            disabled={saving}
            projects={projects.filter((p) => !p.archivedAt && !p.isScratch)}
            scope={scope}
            onChange={setScope}
          />
        </GroupedSection>
      )}
      <GroupedSection title={m(msg({ context: "section heading: project and model" })`Context`)}>
        <ValueRow
          label={m(msg("Project"))}
          value={
            selectedProject?.title ??
            (projects.length > 0 ? m(msg("Choose project")) : m(msg("No projects available")))
          }
          chevron="down"
          disabled={disabled || projects.length === 0}
          menu={
            projects.length === 0 ? undefined : (
              <MenuOverlay
                items={projects.map((project) => ({
                  id: project.id,
                  title: project.title,
                  group: "project",
                  on: project.id === draft.projectId,
                }))}
                onSelect={(id) => {
                  const project = projects.find((item) => item.id === id);
                  if (!project) return;
                  updateDraft((current) => {
                    const selectedProvider = config?.providers.find(
                      (provider) => provider.instanceId === current.modelSelection?.instanceId,
                    );
                    const keepsExplicitModel =
                      current.modelSelectionIsExplicit &&
                      (current.modelSelection === null ||
                        !config?.settings ||
                        (selectedProvider
                          ? resolveReportedProviderEnabled(
                              config.settings,
                              project.id,
                              selectedProvider,
                            )
                          : resolveProjectProviderInstanceEnabled(
                              config.settings,
                              project.id,
                              current.modelSelection.instanceId,
                            )));
                    return {
                      ...changeDraftProject(current, project.id),
                      modelSelection: keepsExplicitModel
                        ? current.modelSelection
                        : scheduledTaskDefaultModel(config, project),
                      modelSelectionIsExplicit: keepsExplicitModel,
                    };
                  });
                  setCheckoutPathRevision((revision) => revision + 1);
                }}
              />
            )
          }
        />
        <ValueRow
          label={m(msg("Model"))}
          value={modelLabel}
          chevron="right"
          // The saved selection only seeds new threads; bound runs use the thread's own model.
          disabled={disabled || draft.threadId !== null}
          onPress={() =>
            openModelPickerForDraft({
              singleModelOnly: asBot,
              environmentId,
              projectId: draft.projectId,
              selection: draft.modelSelection,
              runtimeMode: effectiveRuntimeMode,
              onSelectModel: (modelSelection) =>
                updateDraft((current) => ({
                  ...current,
                  modelSelection,
                  modelSelectionIsExplicit: true,
                })),
              onUpdateRuntimeMode: (runtimeMode) =>
                updateDraft((current) => ({ ...current, runtimeMode })),
            })
          }
        />
        <ValueRow
          label={m(msg("Permissions"))}
          value={m(runtimeModeLabel)}
          chevron="down"
          disabled={disabled || allowedRuntimeModes.length <= 1}
          menu={
            <MenuOverlay
              items={allowedRuntimeModes.map((choice) => ({
                id: choice.mode,
                title: m(choice.label),
                group: "runtime",
                on: choice.mode === effectiveRuntimeMode,
              }))}
              onSelect={(id) => {
                const match = allowedRuntimeModes.find((choice) => choice.mode === id);
                if (match) updateDraft((current) => ({ ...current, runtimeMode: match.mode }));
              }}
            />
          }
        />
      </GroupedSection>
      {asBot ? (
        <>
          <GroupedSection title={m(msg("Avatar"))}>
            <ValueRow
              label={m(msg("Shape"))}
              value={m(BOT_SHAPE_LABELS[avatar.shape])}
              valueIcon={
                <Image
                  image={svgImageLoaderFor(
                    "data:image/svg+xml," + encodeURIComponent(botIconXml(avatar)),
                    84,
                  )}
                  layout={{ width: 28, height: 28 }}
                />
              }
              chevron="down"
              menu={
                <MenuOverlay
                  items={BOT_SHAPES.map((id) => ({
                    id,
                    title: m(BOT_SHAPE_LABELS[id]),
                    group: "shape",
                    on: id === avatar.shape,
                  }))}
                  onSelect={(id) => {
                    const shape = BOT_SHAPES.find((x) => id === x);
                    if (shape) setAvatar({ ...avatar, shape });
                  }}
                />
              }
            />
            <ValueRow
              label={m(msg("Color"))}
              value={m(BOT_COLOR_LABELS[avatar.color])}
              chevron="down"
              menu={
                <MenuOverlay
                  items={BOT_COLORS.map((id) => ({
                    id,
                    title: m(BOT_COLOR_LABELS[id]),
                    group: "color",
                    on: id === avatar.color,
                  }))}
                  onSelect={(id) => {
                    const color = BOT_COLORS.find((x) => id === x);
                    if (color) setAvatar({ ...avatar, tint: undefined, color });
                  }}
                />
              }
            />
            <ValueRow
              label={m(msg("Surface finish"))}
              value={m(BOT_FINISH_LABELS[avatar.finish ?? "smooth"])}
              chevron="down"
              menu={
                <MenuOverlay
                  items={BOT_FINISHES.map((id) => ({
                    id,
                    title: m(BOT_FINISH_LABELS[id]),
                    group: "finish",
                    on: id === (avatar.finish ?? "smooth"),
                  }))}
                  onSelect={(id) => {
                    const finish = BOT_FINISHES.find((x) => id === x);
                    if (finish) setAvatar({ ...avatar, finish });
                  }}
                />
              }
            />
            <ValueRow
              label={m(msg("Face"))}
              value={m(BOT_INK_LABELS[avatar.ink ?? "black"])}
              chevron="down"
              menu={
                <MenuOverlay
                  items={BOT_INKS.map((id) => ({
                    id,
                    title: m(BOT_INK_LABELS[id]),
                    group: "ink",
                    on: id === (avatar.ink ?? "black"),
                  }))}
                  onSelect={(id) => {
                    const ink = BOT_INKS.find((x) => id === x);
                    if (ink) setAvatar({ ...avatar, ink });
                  }}
                />
              }
            />
            <FormField
              label={m(msg("Custom color (#RRGGBB)"))}
              defaultValue={avatar.tint ?? ""}
              onChange={(text) => setAvatar({ ...avatar, tint: text || undefined })}
            />
          </GroupedSection>
          <GroupedSection
            title={m(msg("Daily memory review"))}
            footer={m(
              msg("Time uses the environment's time zone, which may differ from your phone's."),
            )}
          >
            <FormField
              label={m(msg("Time (HH:mm)"))}
              defaultValue={reviewTime}
              disabled={disabled}
              onChange={setReviewTime}
            />
          </GroupedSection>
        </>
      ) : (
        <>
          {offersThreadModes || draft.threadMode !== "new_thread" ? (
            <GroupedSection title={m(msg("Destination"))} footer={destinationFooter}>
              {offersThreadModes ? (
                <ValueRow
                  key="thread-mode"
                  label={m(msg("Runs go to"))}
                  value={m(THREAD_MODE_LABELS[draft.threadMode])}
                  chevron="down"
                  disabled={disabled}
                  menu={
                    <MenuOverlay
                      items={(Object.keys(THREAD_MODE_LABELS) as ScheduledTaskThreadMode[]).map(
                        (mode) => ({
                          id: mode,
                          title: m(THREAD_MODE_LABELS[mode]),
                          group: "thread-mode",
                          on: draft.threadMode === mode,
                        }),
                      )}
                      onSelect={(id) => {
                        if (id === "new_thread") {
                          updateDraft((current) => ({
                            ...unbindDraftFromThread(current),
                            threadMode: id,
                          }));
                        } else if (id === "continue" || id === "fresh_session") {
                          updateDraft((current) => ({ ...current, threadMode: id }));
                        }
                      }}
                    />
                  }
                />
              ) : null}
              {draft.threadMode === "continue" &&
              config?.environment.capabilities.scheduledTaskSendMode === true ? (
                <ValueRow
                  key="send-mode"
                  label={deliveryLabel}
                  value={deliveryMode}
                  chevron="down"
                  disabled={disabled}
                  menu={
                    <MenuOverlay
                      accessibilityTitle={`${deliveryLabel}, ${deliveryMode}`}
                      items={SCHEDULED_TASK_SEND_MODES.map((mode) => ({
                        id: mode,
                        title: m(SCHEDULED_TASK_SEND_MODE_COPY[mode].label),
                        group: "send-mode",
                        on: draft.sendMode === mode,
                      }))}
                      onSelect={(id) => {
                        const mode = SCHEDULED_TASK_SEND_MODES.find(
                          (candidate) => candidate === id,
                        );
                        if (mode) updateDraft((current) => ({ ...current, sendMode: mode }));
                      }}
                    />
                  }
                />
              ) : null}
              {draft.threadMode !== "new_thread" ? (
                <ValueRow
                  key="thread"
                  label={m(msg("Thread"))}
                  value={destinationLabel}
                  chevron="right"
                  // Without thread modes there is no way back to a new thread each run, so stay read-only.
                  disabled={disabled || !offersThreadModes || draft.projectId === null}
                  onPress={() => navigation.push("ScheduledTaskThread")}
                />
              ) : null}
            </GroupedSection>
          ) : null}
          <GroupedSection title={m(msg("Workspace"))}>
            <ValueRow
              label={m(msg("Run in"))}
              value={
                draft.workspace === "worktree"
                  ? m(msg("New worktree"))
                  : draft.workspace === "root"
                    ? m(msg("Project checkout"))
                    : m(msg("Specific checkout"))
              }
              chevron="down"
              disabled={disabled}
              menu={
                <MenuOverlay
                  items={[
                    {
                      id: "worktree",
                      title: m(msg("New worktree")),
                      group: "workspace",
                      on: draft.workspace === "worktree",
                    },
                    {
                      id: "root",
                      title: m(msg("Project checkout")),
                      group: "workspace",
                      on: draft.workspace === "root",
                    },
                    {
                      id: "existing_worktree",
                      title: m(msg("Specific checkout")),
                      group: "workspace",
                      on: draft.workspace === "existing_worktree",
                    },
                  ]}
                  onSelect={(id) => {
                    if (id === "worktree" || id === "root" || id === "existing_worktree") {
                      updateDraft((current) => ({ ...current, workspace: id }));
                    }
                  }}
                />
              }
            />
            {draft.workspace === "worktree" ? (
              <ValueRow
                key="base-branch"
                label={m(msg("Base branch"))}
                value={resolveWorktreeBranchLabel(
                  {
                    branchName: automaticBaseRefLoading ? null : worktreeBaseRef,
                    startFromOrigin: draft.startFromOrigin,
                  },
                  m,
                )}
                chevron="right"
                disabled={disabled || draft.projectId === null}
                onPress={() => navigation.push("ScheduledTaskBranch")}
              />
            ) : null}
            {draft.workspace === "existing_worktree" ? (
              <FormField
                key={`checkout:${checkoutPathRevision}:${base.checkoutPath}`}
                label={m(msg("Checkout path"))}
                placeholder="/path/to/worktree"
                defaultValue={draft.checkoutPath}
                disabled={disabled}
                onChange={(checkoutPath) =>
                  updateDraft((current) => ({
                    ...current,
                    checkoutPath: resolvePastedPath(current.checkoutPath, checkoutPath),
                  }))
                }
              />
            ) : null}
          </GroupedSection>
          <GroupedSection
            title={m(msg({ context: "noun, section heading" })`Schedule`)}
            {...(draft.schedule.mode === "fixed_time"
              ? {
                  footer: m(
                    msg(
                      "Time uses the environment's time zone, which may differ from your phone's.",
                    ),
                  ),
                }
              : {})}
          >
            <View
              key="mode"
              layout={{ paddingLeft: 14, paddingRight: 14, paddingTop: 12, paddingBottom: 12 }}
            >
              <SegmentedControl
                compact
                options={scheduleOptions}
                selected={draft.schedule.mode}
                onSelect={(mode) => {
                  if (disabled) return;
                  if (mode === "webhook" && !draft.prompt.trim()) {
                    updateDraft((current) => ({ ...current, prompt: DEFAULT_WEBHOOK_PROMPT }));
                    setPromptRevision((revision) => revision + 1);
                  }
                  updateDraft((current) => ({
                    ...current,
                    schedule: {
                      ...current.schedule,
                      mode,
                      runAt:
                        mode === "once" && !current.schedule.runAt
                          ? nextLocalHour(Date.now()).toISOString()
                          : current.schedule.runAt,
                    },
                  }));
                }}
              />
            </View>
            {draft.schedule.mode === "fixed_time" ? (
              <>
                <FormField
                  key={`time:${base.schedule.timeOfDay}`}
                  label={m(msg({ context: "time of day" })`Time`)}
                  placeholder="09:00"
                  defaultValue={draft.schedule.timeOfDay}
                  disabled={disabled}
                  onChange={(timeOfDay) => updateSchedule({ timeOfDay: timeOfDay.trim() })}
                />
                <View
                  key="days"
                  layout={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    paddingLeft: 14,
                    paddingRight: 14,
                    paddingTop: 8,
                    paddingBottom: 12,
                  }}
                >
                  {DAYS.map((day) => {
                    const on = draft.schedule.weekdays.includes(day);
                    return (
                      <Pressable
                        key={day}
                        onPress={() => {
                          if (disabled) return;
                          updateDraft((current) => ({
                            ...current,
                            schedule: {
                              ...current.schedule,
                              weekdays: toggleWeekday(current.schedule.weekdays, day),
                            },
                          }));
                        }}
                        layout={{
                          width: 40,
                          height: 32,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                        style={{ background: on ? theme.primary : theme.screen, cornerRadius: 16 }}
                      >
                        <Text fontSize={13} color={on ? theme.primaryForeground : theme.secondary}>
                          {weekdayShortLabel(day, locale)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : draft.schedule.mode === "once" ? (
              <ValueRow
                key="runAt"
                label={m(msg("Date"))}
                value={
                  Number.isNaN(runAt.getTime())
                    ? ""
                    : `${formatRunAtDate(runAt)}, ${formatRunAtTime(runAt)}`
                }
                chevron="right"
                disabled={disabled}
                onPress={() => {
                  const now = new Date();
                  void pickDate({
                    title: m(msg("Date")),
                    confirmText: m(msg("Done")),
                    initial: Number.isNaN(runAt.getTime()) || runAt < now ? now : runAt,
                    minimum: now,
                  }).then((picked) => {
                    if (picked !== undefined) updateSchedule({ runAt: picked });
                  });
                }}
              />
            ) : draft.schedule.mode === "interval" ? (
              <>
                <FormField
                  key={`interval:${base.schedule.intervalMinutes}`}
                  label={m(msg("Minutes between runs"))}
                  defaultValue={draft.schedule.intervalMinutes}
                  disabled={disabled}
                  onChange={(intervalMinutes) => updateSchedule({ intervalMinutes })}
                />
                {!intervalValid ? (
                  <Caption key="interval-error" tone="danger">
                    {m(
                      msg(
                        "Intervals must be at least 1 minute. Update this interval before saving.",
                      ),
                    )}
                  </Caption>
                ) : task?.schedule.type === "interval" && task.schedule.everyMs < 60_000 ? (
                  <Caption key="interval-legacy">
                    {m(
                      msg(
                        "This task previously ran more than once per minute. Saving requires an interval of at least 1 minute.",
                      ),
                    )}
                  </Caption>
                ) : null}
              </>
            ) : webhookDenial !== undefined && draft.enabled ? (
              <Caption key="webhook-denied">
                {m(
                  msg`${{ reason: webhookDenial }} Switch the task to a timer, or turn it off, to save it.`,
                )}
              </Caption>
            ) : (
              <>
                <WebhookScheduleDetails
                  key="webhook"
                  environmentId={environmentId}
                  task={task}
                  signatureConfigured={draft.schedule.signature !== null}
                  disabled={disabled}
                />
                <Hairline key="max-age-separator" />
                <FormField
                  key={`max-age:${base.schedule.maxDeliveryAgeMinutes}`}
                  label={m(msg("Skip requests older than (minutes)"))}
                  placeholder={m(msg("Run every request"))}
                  defaultValue={draft.schedule.maxDeliveryAgeMinutes}
                  disabled={disabled}
                  onChange={(maxDeliveryAgeMinutes) => updateSchedule({ maxDeliveryAgeMinutes })}
                />
                <WebhookFilterRows
                  key="filters"
                  filters={draft.schedule.filters}
                  disabled={disabled}
                  onChange={(update) =>
                    updateDraft((current) => ({
                      ...current,
                      schedule: { ...current.schedule, filters: update(current.schedule.filters) },
                    }))
                  }
                />
                <Hairline key="replay-separator" />
                <View key="replay">
                  <FormField
                    key={base.schedule.replayKey}
                    label={m(msg("Duplicate request key"))}
                    placeholder="{{headers.delivery-id}}"
                    defaultValue={draft.schedule.replayKey}
                    disabled={disabled}
                    onChange={(replayKey) => updateSchedule({ replayKey })}
                  />
                  <Caption>
                    {m(msg("Requests with the same key run only once within 7 days."))}
                  </Caption>
                </View>
                <Hairline key="coalesce-key-separator" />
                <FormField
                  key={`coalesce-key:${base.schedule.coalesceKey}`}
                  label={m(msg("Coalesce key template"))}
                  placeholder="{{body.id}}"
                  defaultValue={draft.schedule.coalesceKey}
                  disabled={disabled}
                  onChange={(coalesceKey) => updateSchedule({ coalesceKey })}
                />
                <Hairline key="coalesce-window-separator" />
                <View key="coalesce-window">
                  <FormField
                    key={base.schedule.coalesceWindowSeconds}
                    label={m(msg("Coalesce window (seconds, 10–3600)"))}
                    placeholder="120"
                    defaultValue={draft.schedule.coalesceWindowSeconds}
                    disabled={disabled}
                    onChange={(coalesceWindowSeconds) => updateSchedule({ coalesceWindowSeconds })}
                  />
                  <Caption>
                    {m(
                      msg(
                        "Coalescing runs the latest payload when the window from the first delivery closes. Empty keys run normally.",
                      ),
                    )}
                  </Caption>
                </View>
              </>
            )}
            {offersGateScripts && draft.schedule.mode !== "webhook" ? (
              <View key="gate">
                <Hairline />
                <FormField
                  key={base.gateScript}
                  label={m(msg("Gate script (optional)"))}
                  // oxlint-disable-next-line t3code/no-untranslated-copy -- example shell command
                  placeholder='test -n "$(git status --porcelain)"'
                  defaultValue={draft.gateScript}
                  disabled={disabled}
                  onChange={(gateScript) => updateDraft((current) => ({ ...current, gateScript }))}
                />
                <Caption>
                  {m(msg("Runs before each scheduled run. The agent starts only if it exits 0."))}
                </Caption>
              </View>
            ) : null}
            <View
              key="enabled"
              layout={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 52,
                paddingLeft: 18,
                paddingRight: 18,
              }}
            >
              <Text fontSize={17} color={theme.foreground} layout={{ flex: 1 }}>
                {m(msg({ context: "switch label, whether the task runs" })`Enabled`)}
              </Text>
              <Switch
                value={draft.enabled}
                disabled={disabled}
                onChange={(enabled) => updateDraft((current) => ({ ...current, enabled }))}
              />
            </View>
          </GroupedSection>
        </>
      )}
      <GroupedSection>
        <ActionRow
          icon="checkmark.circle"
          title={
            asBot
              ? m(msg("Create bot"))
              : task === null
                ? m(msg("Create task"))
                : m(msg("Save changes"))
          }
          busyTitle={m(msg("Saving…"))}
          busy={saving}
          disabled={
            disabled ||
            (asBot && (!offersBots || botModes.length === 0)) ||
            (!asBot && automaticBaseRefLoading) ||
            // The server refuses an enabled webhook task under this policy.
            (draft.enabled && draft.schedule.mode === "webhook" && webhookDenial !== undefined)
          }
          onPress={() => void save()}
        />
      </GroupedSection>
    </SettingsPage>
  );
}

function WebhookScheduleDetails(props: {
  readonly environmentId: EnvironmentId;
  readonly task: ScheduledTask | null;
  readonly signatureConfigured: boolean;
  readonly disabled: boolean;
}) {
  const { environmentId, task } = props;
  const m = useMessages();
  const theme = useTheme();
  const [rotating, setRotating] = useState(false);
  const connection = useAtomValue(environmentSession.preparedConnectionValueAtom(environmentId));
  const httpBaseUrl = connection._tag === "Some" ? connection.value.httpBaseUrl : null;
  const webhook = task?.schedule.type === "webhook" ? task.webhook : undefined;
  const resolved = webhook ? webhookAddress(webhook, httpBaseUrl, m) : null;
  const rotate = async (id: ScheduledTask["id"]) => {
    const choice = await showAlert(
      m(msg("Rotate URL?")),
      m(msg("The current URL stops working immediately.")),
      [
        { title: m(msg("Cancel")), style: "cancel" },
        {
          title: m(msg({ context: "verb, replace the webhook URL" })`Rotate`),
          style: "destructive",
        },
      ],
    );
    if (choice !== 1) return;
    setRotating(true);
    const result = await runAtomCommand(
      appAtomRegistry,
      serverEnvironment.rotateScheduledTaskWebhookToken,
      { environmentId, input: { id } },
      { reportFailure: false },
    );
    setRotating(false);
    alertFailure(m(msg("Could not rotate URL")), result);
  };
  return (
    <View layout={{ gap: 8, paddingLeft: 18, paddingRight: 18, paddingTop: 12, paddingBottom: 12 }}>
      <Text fontSize={14} color={theme.secondary} numberOfLines={0}>
        {m(
          msg`The prompt can use ${{ body: "{{body.a.b}}" }}, ${{ headers: "{{headers.name}}" }}, ${{ query: "{{query.name}}" }}, ${{ wholeBody: "{{body}}" }} and ${{ request: "{{request}}" }}. The filled-in prompt is all the agent sees.`,
        )}
      </Text>
      {task === null || resolved === null ? (
        <Text fontSize={14} color={theme.secondary} numberOfLines={0}>
          {m(msg("Save the task to get its webhook URL."))}
        </Text>
      ) : (
        <>
          <Pressable
            onPress={() => {
              if (resolved.copyable) copyText(resolved.address);
            }}
            layout={{ gap: 4 }}
          >
            <Text fontSize={17} color={theme.foreground}>
              {resolved.copyable ? m(msg("Webhook URL")) : m(msg("Webhook path"))}
            </Text>
            <Text fontSize={14} color={theme.secondary} numberOfLines={2}>
              {resolved.address}
            </Text>
          </Pressable>
          {resolved.note !== null ? (
            <Text fontSize={14} color={theme.secondary} numberOfLines={0}>
              {resolved.note}
            </Text>
          ) : null}
          <Button
            label={rotating ? m(msg("Rotating…")) : m(msg("Rotate URL"))}
            tone="danger"
            compact
            disabled={props.disabled || rotating}
            onPress={() => void rotate(task.id)}
          />
        </>
      )}
      {props.signatureConfigured ? (
        <Text fontSize={14} color={theme.secondary} numberOfLines={0}>
          {m(msg("Signature check configured on desktop/web."))}
        </Text>
      ) : null}
    </View>
  );
}

/** The grouped card's row separator, for rows nested inside one card row. */
function Hairline() {
  const theme = useTheme();
  return <View layout={{ height: 1, marginLeft: 18 }} style={{ background: theme.separator }} />;
}

function WebhookFilterRows(props: {
  readonly filters: ReadonlyArray<WebhookFilterDraft>;
  readonly disabled: boolean;
  readonly onChange: (
    update: (filters: ReadonlyArray<WebhookFilterDraft>) => ReadonlyArray<WebhookFilterDraft>,
  ) => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  const update = (id: WebhookFilterDraft["id"], patch: Partial<WebhookFilterDraft>) =>
    props.onChange((filters) =>
      filters.map((filter) => (filter.id === id ? { ...filter, ...patch } : filter)),
    );
  return (
    <View>
      {props.filters.map((filter, index) => (
        <View key={filter.id}>
          <Hairline />
          <View
            layout={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingLeft: 18,
              paddingRight: 18,
              paddingTop: 12,
            }}
          >
            <Text fontSize={14} color={theme.secondary} layout={{ flex: 1 }}>
              {m(msg`Filter ${{ number: index + 1 }}`)}
            </Text>
            <Pressable
              onPress={() => {
                if (!props.disabled)
                  props.onChange((filters) => removeWebhookFilterDraft(filters, filter.id));
              }}
            >
              <Icon name="trash" size={16} color={theme.danger} />
            </Pressable>
          </View>
          <FormField
            label={m(msg({ context: "webhook payload field path" })`Path`)}
            placeholder="body.action"
            defaultValue={filter.path}
            disabled={props.disabled}
            onChange={(path) => update(filter.id, { path })}
          />
          <ValueRow
            label={m(msg({ context: "noun, the comparison a webhook filter applies" })`Test`)}
            value={m(WEBHOOK_FILTER_OPS.find((option) => option.op === filter.op)?.label ?? "")}
            chevron="down"
            disabled={props.disabled}
            menu={
              <MenuOverlay
                items={WEBHOOK_FILTER_OPS.map((option) => ({
                  id: option.op,
                  title: m(option.label),
                  group: "op",
                  on: option.op === filter.op,
                }))}
                onSelect={(id) => {
                  const known = WEBHOOK_FILTER_OPS.find((option) => option.op === id);
                  if (known) update(filter.id, { op: known.op });
                }}
              />
            }
          />
          {filter.op === "exists" ? null : (
            <FormField
              label={filter.op === "in" ? m(msg("Values, comma-separated")) : m(msg("Value"))}
              // oxlint-disable-next-line t3code/no-untranslated-copy -- webhook action values
              placeholder={filter.op === "in" ? "opened, reopened" : "opened"}
              defaultValue={filter.value}
              disabled={props.disabled}
              onChange={(value) => update(filter.id, { value })}
            />
          )}
        </View>
      ))}
      {props.filters.length < MAX_WEBHOOK_FILTERS ? (
        <View>
          <Hairline />
          <ActionRow
            icon="plus"
            title={m(msg("Add filter"))}
            disabled={props.disabled}
            onPress={() =>
              props.onChange((filters) =>
                filters.length < MAX_WEBHOOK_FILTERS
                  ? [...filters, emptyWebhookFilterDraft()]
                  : filters,
              )
            }
          />
        </View>
      ) : null}
      {props.filters.length > 0 ? (
        <Caption>
          {m(
            msg(
              "Runs only when every filter matches. Other requests are logged as filtered. Separate “is one of” values with commas; a value can't contain a comma.",
            ),
          )}
        </Caption>
      ) : null}
    </View>
  );
}

type BotPanelProps = {
  threadRef: ScopedThreadRef;
  environmentLabel: string | null;
  status: string;
  onViewLog: (() => void) | undefined;
  onFreshStart: (() => void) | undefined;
  onClose: () => void;
};

export function BotPanel(props: BotPanelProps) {
  const detail = useAtomValue(environmentThreadDetails.threadAtom(props.threadRef));
  const thread = detail?.projection.thread;
  return thread?.bot ? (
    <BotPanelForm key={thread.id} {...props} thread={thread} profile={thread.bot} />
  ) : null;
}

function BotAssignments({
  scope,
  onChange,
  primary,
  projects,
  disabled,
}: {
  scope: BotScope;
  onChange: (scope: BotScope) => void;
  primary: string | null;
  projects: readonly { id: ProjectId; title: string }[];
  disabled: boolean;
}) {
  const m = useMessages();
  const theme = useTheme();
  const control = (label: string, checked: boolean, change: (value: boolean) => void) => (
    <View layout={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
      <View layout={{ flex: 1 }}>
        <Text fontSize={16} color={theme.foreground}>
          {label}
        </Text>
      </View>
      <Switch value={checked} disabled={disabled} onChange={change} />
    </View>
  );
  return (
    <>
      {scope.chiefOfStaff && (
        <>
          {control(
            m(msg("Monitor failures and stalled bots")),
            !!scope.monitorTeam,
            (monitorTeam) => onChange({ ...scope, monitorTeam }),
          )}
          {control(m(msg("Daily team brief")), scope.briefTime !== undefined, (enabled) =>
            onChange(setBotBrief(scope, enabled)),
          )}
          {scope.briefTime !== undefined && (
            <FormField
              label={m(msg("Time (HH:mm)"))}
              defaultValue={scope.briefTime}
              disabled={disabled}
              onChange={(briefTime) => onChange({ ...scope, briefTime })}
            />
          )}
          <Text fontSize={13} color={theme.secondary}>
            {m(
              msg(
                "Automatic check-ins use your provider quota. Times follow the environment’s time zone.",
              ),
            )}
          </Text>
        </>
      )}
      {!scope.chiefOfStaff &&
        projects
          .filter((p) => p.id !== primary)
          .map((p) => (
            <View key={p.id}>
              {control(p.title, scope.additionalProjectIds?.includes(p.id) ?? false, () =>
                onChange(toggleBotProject(scope, p.id)),
              )}
            </View>
          ))}
    </>
  );
}

function BotPanelForm(
  props: BotPanelProps & {
    thread: OrchestrationV2AppThread;
    profile: ProjectBot;
  },
) {
  const m = useMessages();
  const locale = useLocale();
  const {
    thread,
    threadRef: { environmentId, threadId },
  } = props;
  const [initial] = useState(() =>
    botProfileDraft(props.profile, thread.title, thread.modelSelection),
  );
  const conversationWidths = useAtomValue(preferencesAtom, (p) => p.conversationWidths);
  const [initialWidth] = useState(() => getBotChatWidth(conversationWidths, props.threadRef));
  const [width, setWidth] = useState<ChatWidth | null>(initialWidth);
  const widthOptions = botWidthOptions(conversationWidths, width, m);
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [memory, setMemory] = useState<{
    engine: AgentMemory;
    previous: string;
    text: string;
  } | null>(null);
  const canEditMemory = useAtomValue(
    orchestrationEnvironment.botMemory.permissionAtom(environmentId),
  );
  const config = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const tasks = AsyncResult.getOrElse(useAtomValue(tasksAtom(environmentId)), () => null);
  const available = buildModelOptions(config, thread.modelSelection, thread.projectId);
  const fail = (label: string) => void showAlert(m(msg("Details and conversations")), label);
  const [primary, setPrimary] = useState(thread.projectId);
  const canMove = useAtomValue(
    projectEnvironment.moveThreadWorkspace.permissionAtom(environmentId),
  );
  const projects = useAtomValue(environmentProjects.projectsAtom).filter(
    (p) => p.environmentId === environmentId && !p.archivedAt,
  );
  const update = botProfileUpdate(
    threadId,
    { ...draft, scope: botScopeForProject(draft.scope, primary) },
    initial,
  );
  const note = async (save: boolean) => {
    if (busy || !canEditMemory) return;
    setBusy(true);
    const result = await runAtomCommand(appAtomRegistry, orchestrationEnvironment.botMemory, {
      environmentId,
      input: { threadId, ...(save && memory ? { update: memory } : {}) },
    });
    setBusy(false);
    if (result._tag === "Failure") return fail(atomCommandFailureMessage(result, m));
    setMemory({
      engine: result.value.engine,
      text: result.value.text,
      previous: result.value.text,
    });
    if (result.value.synced === false)
      fail(m(msg("Saved on this server. The memory provider did not sync.")));
  };
  const saveProfile = async () => {
    if (!update || busy) return;
    setBusy(true);
    if (primary !== thread.projectId) {
      const moved = await runAtomCommand(appAtomRegistry, projectEnvironment.moveThreadWorkspace, {
        environmentId,
        input: { threadId, target: { type: "project", projectId: primary } },
      });
      if (moved._tag === "Failure") {
        setBusy(false);
        return fail(atomCommandFailureMessage(moved, m));
      }
    }
    if (update.botProfile || update.title || update.modelSelection) {
      const result = await runAtomCommand(appAtomRegistry, threadEnvironment.updateMetadata, {
        environmentId,
        input: update,
      });
      if (result._tag === "Failure") {
        setBusy(false);
        return fail(atomCommandFailureMessage(result, m));
      }
    }
    if (width !== initialWidth) {
      const next = {
        ...conversationWidths,
        botChatWidthOverrides: setBotChatWidth(conversationWidths, props.threadRef, width),
      };
      try {
        await savePreferences({ conversationWidths: next });
      } catch {
        setBusy(false);
        return fail(m(msg("Could not save settings")));
      }
    }
    setBusy(false);
    props.onClose();
  };
  const menu = (
    label: string,
    value: string,
    choices: readonly { id: string; title: string; selected: boolean }[],
    choose: (id: string) => void,
  ) => (
    <ValueRow
      label={label}
      value={value}
      chevron="down"
      disabled={busy}
      menu={
        <MenuOverlay
          items={choices.map(({ id, title, selected }) => ({
            id,
            title,
            group: label,
            on: selected,
          }))}
          onSelect={choose}
        />
      }
    />
  );
  const modelPicker = (index: number, item?: ModelSelection) => {
    const choices = botModelChoices(available, draft.models, index);
    const label =
      index === 0
        ? m(msg("Model"))
        : item
          ? m(msg("Fallback models")) + " " + index
          : m(msg("Add fallback"));
    return menu(
      label,
      choices.find((c) => c.selected)?.title ?? item?.model ?? "",
      choices,
      (id) => {
        const selected = choices.find((c) => c.id === id);
        if (!selected || selected.selected) return;
        const models = [...draft.models];
        models[index] = selected.selection;
        setDraft({ ...draft, models });
      },
    );
  };
  const provider = config?.providers.find((p) => p.instanceId === draft.models[0]?.instanceId);
  const routines = tasks?.tasks.filter((t) => t.threadId === threadId) ?? [];
  const project = useAtomValue(
    environmentProjects.projectAtom({ environmentId, projectId: thread.projectId }),
  );
  const workspace = botWorkspaceLines(thread, project?.title, props.environmentLabel, available);
  const access = RUNTIME_MODE_CHOICES.find((choice) => choice.mode === thread.runtimeMode);
  const canSchedule = useAtomValue(
    serverEnvironment.setScheduledTaskEnabled.permissionAtom(environmentId),
  );
  const setRoutine = async (task: ScheduledTask, enabled: boolean) => {
    if (busy || !canSchedule) return;
    setBusy(true);
    const result = await runAtomCommand(
      appAtomRegistry,
      serverEnvironment.setScheduledTaskEnabled,
      {
        environmentId,
        input: { id: task.id, enabled },
      },
    );
    setBusy(false);
    if (result._tag === "Failure") fail(atomCommandFailureMessage(result, m));
  };
  const theme = useTheme();
  const changedMemory = !!memory && memory.text !== memory.previous;
  return (
    <SettingsPage>
      <ActionRow
        title={m(msg("Back to chat"))}
        icon="chevron.left"
        disabled={busy}
        onPress={props.onClose}
      />
      <View layout={{ alignItems: "center" }}>
        <Image
          image={svgImageLoaderFor(
            "data:image/svg+xml," + encodeURIComponent(botIconXml(draft.avatar)),
            180,
          )}
          layout={{ width: 60, height: 60 }}
        />
      </View>
      <GroupedSection title={m(msg("Activity and project"))}>
        <TextBlock
          lines={[
            [props.status, access && m(access.label)].filter(Boolean).join(" · "),
            ...workspace,
          ]}
        />
        {props.onViewLog && (
          <ActionRow
            title={m(msg("View activity log"))}
            icon="list.bullet.rectangle"
            disabled={busy || draft !== initial || width !== initialWidth || changedMemory}
            onPress={props.onViewLog}
          />
        )}
      </GroupedSection>
      {routines.length > 0 && (
        <GroupedSection title={m(msg("Routines"))}>
          {routines.map((task) => (
            <View
              key={task.id}
              layout={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}
            >
              <View layout={{ flex: 1, gap: 4 }}>
                <Text fontSize={17} color={theme.foreground}>
                  {task.title}
                </Text>
                <Text fontSize={14} color={theme.secondary}>
                  {describeSchedule(task, tasks?.timeZone, m, locale)}
                </Text>
              </View>
              <Switch
                value={task.enabled}
                disabled={!canSchedule || busy}
                onChange={(enabled) => void setRoutine(task, enabled)}
              />
            </View>
          ))}
        </GroupedSection>
      )}
      {config?.environment.capabilities.botScopes && (
        <GroupedSection
          title={
            draft.scope.chiefOfStaff ? m(msg("Chief of Staff")) : m(msg("Additional projects"))
          }
        >
          {!draft.scope.chiefOfStaff &&
            canMove &&
            menu(
              m(msg("Starting project")),
              projects.find((p) => p.id === primary)?.title ?? m(msg("No project")),
              projects.map((p) => ({ id: p.id, title: p.title, selected: p.id === primary })),
              (id) => setPrimary(ProjectId.make(id)),
            )}
          <BotAssignments
            primary={primary}
            disabled={busy}
            projects={projects.filter((p) => !p.isScratch)}
            scope={draft.scope}
            onChange={(scope) => setDraft({ ...draft, scope })}
          />
        </GroupedSection>
      )}
      <GroupedSection title={m(msg("Edit profile"))}>
        <FormField
          label={m(msg("Name"))}
          defaultValue={draft.title}
          onChange={(title) => setDraft({ ...draft, title })}
          disabled={busy}
        />
        {menu(
          m(msg("Avatar")),
          m(BOT_SHAPE_LABELS[draft.avatar.shape]),
          BOT_SHAPES.map((id) => ({
            id,
            title: m(BOT_SHAPE_LABELS[id]),
            selected: id === draft.avatar.shape,
          })),
          (id) => {
            const shape = BOT_SHAPES.find((x) => x === id);
            if (shape) setDraft({ ...draft, avatar: { ...draft.avatar, shape } });
          },
        )}
        {menu(
          m(msg("Color")),
          m(BOT_COLOR_LABELS[draft.avatar.color]),
          BOT_COLORS.map((id) => ({
            id,
            title: m(BOT_COLOR_LABELS[id]),
            selected: id === draft.avatar.color,
          })),
          (id) => {
            const color = BOT_COLORS.find((x) => x === id);
            if (color) setDraft({ ...draft, avatar: { ...draft.avatar, tint: undefined, color } });
          },
        )}
        {menu(
          m(msg("Surface finish")),
          m(BOT_FINISH_LABELS[draft.avatar.finish ?? "smooth"]),
          BOT_FINISHES.map((id) => ({
            id,
            title: m(BOT_FINISH_LABELS[id]),
            selected: id === (draft.avatar.finish ?? "smooth"),
          })),
          (id) => {
            const finish = BOT_FINISHES.find((x) => x === id);
            if (finish) setDraft({ ...draft, avatar: { ...draft.avatar, finish } });
          },
        )}
        {menu(
          m(msg("Face")),
          m(BOT_INK_LABELS[draft.avatar.ink ?? "black"]),
          BOT_INKS.map((id) => ({
            id,
            title: m(BOT_INK_LABELS[id]),
            selected: id === (draft.avatar.ink ?? "black"),
          })),
          (id) => {
            const ink = BOT_INKS.find((x) => x === id);
            if (ink) setDraft({ ...draft, avatar: { ...draft.avatar, ink } });
          },
        )}
        <FormField
          label={m(msg("Custom color (#RRGGBB)"))}
          defaultValue={draft.avatar.tint ?? ""}
          onChange={(text) =>
            setDraft({ ...draft, avatar: { ...draft.avatar, tint: text || undefined } })
          }
        />
        {menu(m(msg("Chat width")), widthOptions.title, widthOptions.choices, (id) => {
          const choice = widthOptions.choices.find((item) => item.id === id);
          if (choice) setWidth(choice.width);
        })}
        <FormField
          multiline
          label={m(msg("Instructions (optional)"))}
          defaultValue={draft.instructions}
          onChange={(instructions) => setDraft({ ...draft, instructions })}
          disabled={busy}
        />
      </GroupedSection>
      <GroupedSection title={m(msg("Model"))}>
        {draft.models.map((item, index) => (
          <View key={item.instanceId + "-" + item.model}>
            {modelPicker(index, item)}
            {index > 0 && (
              <Button
                label={m(msg("Remove"))}
                disabled={busy}
                tone="secondary"
                onPress={() =>
                  setDraft({ ...draft, models: draft.models.filter((_, i) => i !== index) })
                }
              />
            )}
          </View>
        ))}
        {draft.models.length < 4 ? modelPicker(draft.models.length) : null}
      </GroupedSection>
      <Button
        label={m(msg("Save changes"))}
        onPress={() => void saveProfile()}
        disabled={!update || busy || (draft === initial && width === initialWidth) || changedMemory}
      />
      <ConnectedApps environmentId={environmentId} threadId={threadId} />
      <GroupedSection title={m(msg("What I remember"))}>
        {memory ? <Note>{memory.engine}</Note> : null}
        {memory && memory.engine !== "off" ? (
          <>
            <FormField
              multiline
              label={m(msg("Memory"))}
              defaultValue={memory.text}
              disabled={busy}
              onChange={(text) => setMemory({ ...memory, text })}
            />
            <Button
              label={m(msg("Save changes"))}
              disabled={busy || !changedMemory || memory.text.length > 2800}
              onPress={() => void note(true)}
            />
          </>
        ) : !memory ? (
          <Button
            label={m(msg("Memory"))}
            disabled={!canEditMemory || busy}
            tone="secondary"
            onPress={() => void note(false)}
          />
        ) : null}
      </GroupedSection>
      <GroupedSection title={m(msg("Skills"))}>
        {provider?.skills
          .filter((s) => s.enabled)
          .map((skill) => (
            <Note key={skill.path}>{skill.displayName ?? skill.name}</Note>
          ))}
      </GroupedSection>
      <Button
        label={m(msg("Start fresh"))}
        tone="secondary"
        disabled={!props.onFreshStart || busy || draft !== initial || changedMemory}
        onPress={() => {
          props.onFreshStart?.();
          props.onClose();
        }}
      />
    </SettingsPage>
  );
}
