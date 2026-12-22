import {
  MAX_AGENT_MODELS,
  type AgentOrchestration,
  type AgentOrchestrationProfile,
  type ModelCapabilities,
  type ModelSelection,
  type OrchestrationV2TurnItem,
  ProviderInstanceId,
  type ServerProvider,
  type ServerSettings,
  type ServerSettingsPatch,
} from "@t3tools/contracts";
import {
  getProviderOptionCurrentLabel,
  getProviderOptionCurrentValue,
  getProviderOptionDescriptors,
  modelSelectionsEqual,
  resolveSelectableModel,
} from "@t3tools/shared/model";
import * as Schema from "effect/Schema";
import { isReasoningSelect, selectableProviderOptionChoices } from "./modelTraits.ts";
import { resolveModelShortName } from "./providerClients.ts";

export { MAX_AGENT_MODELS };
export type AgentRole = keyof AgentOrchestration;
export const EMPTY_AGENT_ORCHESTRATION: AgentOrchestration = { orchestrator: [], executor: [] };

const isInstanceId = Schema.is(ProviderInstanceId);

export function resolveAgentStageNotice(item: OrchestrationV2TurnItem | null | undefined) {
  if (item?.type !== "system_notice") return null;
  if (item.agentStage) return item.agentStage;

  // Older servers stored only the text. Restrict parsing to their stage signals.
  if (!/:signal:agent-stage-\d+$/.test(item.id)) return null;
  const match = /^((?:Orchestrator|Executor)(?: · fallback \d+)?) → (.+) · (\S+)$/u.exec(
    item.message,
  );
  if (!match) return null;
  const [, label, model, instanceId] = match;
  if (!label || !model || !isInstanceId(instanceId)) return null;
  return { label, model, instanceId };
}

export function orchestratorDisplayName(shortName: string, fullName?: string): string {
  if (fullName?.startsWith("Gemini ")) return fullName;
  return shortName.replace(/^(?:GPT[- ])?(\d+(?:\.\d+)+) (\p{Lu}\p{L}*)(?= |$)/u, "$2 $1");
}

export function includesEffortLabel(name: string, effort: string | null | undefined) {
  return !!effort && name.toLowerCase().endsWith(` ${effort.toLowerCase()}`);
}

export function singleModelSelection(selection: ModelSelection): ModelSelection {
  const { orchestration: _, ...single } = selection;
  return single;
}

export function invalidAgentExecutor(
  selection: ModelSelection,
  provider: ServerProvider | undefined,
) {
  const primary = selection.orchestration?.executor[0];
  return (
    !provider ||
    provider.status === "disabled" ||
    primary?.instanceId !== selection.instanceId ||
    primary.model !== selection.model
  );
}

export function hasAgentModel(
  config: AgentOrchestration,
  role: AgentRole,
  model: ModelSelection,
  exceptIndex?: number,
) {
  return config[role].some(
    (entry, index) =>
      index !== exceptIndex && entry.instanceId === model.instanceId && entry.model === model.model,
  );
}

export function updateAgentModel(
  config: AgentOrchestration,
  role: AgentRole,
  index: number,
  model: ModelSelection | null,
): AgentOrchestration {
  const chain = [...config[role]];
  if (index < 0 || index > chain.length || index >= MAX_AGENT_MODELS) return config;
  if (model === null) chain.splice(index, 1);
  else {
    if (hasAgentModel(config, role, model, index)) return config;
    chain[index] = singleModelSelection(model);
  }
  return { ...config, [role]: chain };
}

export function moveAgentModel(
  config: AgentOrchestration,
  role: AgentRole,
  from: number,
  to: number,
): AgentOrchestration {
  const chain = [...config[role]];
  const model = chain[from];
  if (!model || from === to || !chain[to]) return config;
  chain.splice(from, 1);
  chain.splice(to, 0, model);
  return { ...config, [role]: chain };
}

export function withExecutorOptions(
  config: AgentOrchestration,
  options: ModelSelection["options"],
): AgentOrchestration {
  const executor = config.executor[0];
  if (!executor) return config;
  return updateAgentModel(config, "executor", 0, {
    instanceId: executor.instanceId,
    model: executor.model,
    ...(options ? { options } : {}),
  });
}

export function orchestrationSelection(
  config: AgentOrchestration | null | undefined,
  profileId?: string,
): ModelSelection | null {
  const executor = config?.executor[0];
  if (!executor || !config?.orchestrator[0]) return null;
  return { ...executor, orchestration: profileId ? { ...config, profileId } : config };
}

interface AgentCatalogModel {
  readonly key: string;
  readonly label: string;
  readonly providerLabel: string;
  readonly subtitle?: string;
  readonly providerSubProviders?: ServerProvider["subProviders"];
  readonly selection: ModelSelection;
  readonly capabilities: ModelCapabilities | null;
}

export type AgentProfileSettings = Pick<
  ServerSettings,
  "agentOrchestration" | "agentOrchestrationProfiles"
>;
export type AgentProfilePatch = Pick<
  ServerSettingsPatch,
  "agentOrchestration" | "agentOrchestrationProfiles"
>;

export interface AgentProfileDraft {
  readonly id: string;
  readonly edits: Readonly<Record<string, AgentOrchestrationProfile | null>>;
}

function sameConfig(a: AgentOrchestration, b: AgentOrchestration) {
  return (["orchestrator", "executor"] as const).every(
    (role) =>
      a[role].length === b[role].length &&
      a[role].every((model, index) => modelSelectionsEqual(model, b[role][index]!)),
  );
}

function profilePatch(
  edits: AgentProfileDraft["edits"],
  saved: Readonly<Record<string, AgentOrchestrationProfile>>,
): AgentProfilePatch | null {
  const profiles: Record<string, AgentOrchestrationProfile | null> = {};
  let defaults: AgentOrchestration | null | undefined;
  for (const [id, next] of Object.entries(edits)) {
    const before = saved[id];
    if (next && before && next.name === before.name && sameConfig(next.config, before.config))
      continue;
    if (!next && !before) continue;
    if (id === "default") {
      const config = next?.config;
      defaults = config && (config.orchestrator.length || config.executor.length) ? config : null;
    } else {
      profiles[id] = next;
    }
  }
  const hasProfiles = Object.keys(profiles).length > 0;
  if (defaults === undefined && !hasProfiles) return null;
  return {
    ...(defaults !== undefined ? { agentOrchestration: defaults } : {}),
    ...(hasProfiles ? { agentOrchestrationProfiles: profiles } : {}),
  };
}

export function agentProfileEditor(input: {
  readonly settings: AgentProfileSettings | null | undefined;
  readonly draft: AgentProfileDraft | null;
  readonly selection?: ModelSelection | null | undefined;
  readonly defaultName: string;
  readonly customName: string;
  readonly newId: () => string;
}) {
  const chat = input.selection !== undefined;
  const defaults = {
    name: input.defaultName,
    config: input.settings?.agentOrchestration ?? EMPTY_AGENT_ORCHESTRATION,
  };
  const saved: Record<string, AgentOrchestrationProfile> = {
    default: defaults,
    ...input.settings?.agentOrchestrationProfiles,
  };
  const edits = input.draft?.edits ?? {};
  const profiles = { ...saved };
  for (const [key, edit] of Object.entries(edits)) {
    if (edit) profiles[key] = edit;
    else delete profiles[key];
  }

  const active = input.selection?.orchestration;
  let initial = active?.profileId ?? "default";
  if (active && (!Object.hasOwn(saved, initial) || !sameConfig(active, saved[initial]!.config))) {
    initial = "custom";
    profiles.custom ??= {
      name: input.customName,
      config: { orchestrator: active.orchestrator, executor: active.executor },
    };
  }
  const requested = input.draft?.id ?? initial;
  const id = Object.hasOwn(profiles, requested) ? requested : "default";
  const { name, config } = profiles[id]!;
  const options = Object.entries(profiles).map(([key, profile]) => ({
    id: key,
    name: profile.name,
    orchestrator: profile.config.orchestrator[0],
  }));
  const select = (key: string): AgentProfileDraft => ({
    id: Object.hasOwn(profiles, key) ? key : id,
    edits,
  });
  const edit = (key: string, value: AgentOrchestrationProfile | null): AgentProfileDraft => ({
    id: value ? key : "default",
    edits: { ...edits, [key]: value },
  });
  const nameError = (value: string, renaming = false) => {
    const trimmed = value.trim();
    if (!trimmed) return "empty";
    if (trimmed.length > 64) return "long";
    const key = trimmed.toLowerCase();
    if (
      key === input.customName.toLowerCase() ||
      options.some((option) => (!renaming || option.id !== id) && option.name.toLowerCase() === key)
    )
      return "duplicate";
    return null;
  };
  return {
    id,
    name,
    profiles: options,
    config,
    patch: chat ? null : profilePatch(edits, saved),
    apply: orchestrationSelection(config, id === "default" || id === "custom" ? undefined : id),
    exit: active && input.selection ? singleModelSelection(input.selection) : null,
    select,
    nameError,
    change: (next: AgentOrchestration) =>
      chat
        ? edit("custom", { name: input.customName, config: next })
        : edit(id, { name, config: next }),
    create: (value: string, copy = false) =>
      chat || nameError(value)
        ? select(id)
        : edit(input.newId(), {
            name: value.trim(),
            config: copy ? config : EMPTY_AGENT_ORCHESTRATION,
          }),
    rename: (value: string) =>
      chat || id === "default" || nameError(value, true)
        ? select(id)
        : edit(id, { name: value.trim(), config }),
    remove: () => (chat || id === "default" ? select(id) : edit(id, null)),
  };
}

/** Both native pickers show the provider's reasoning levels alongside the model order controls. */
export function agentChainRows(
  config: AgentOrchestration,
  role: AgentRole,
  catalog: ReadonlyArray<AgentCatalogModel>,
  labels: { readonly up: string; readonly down: string; readonly remove: string },
  primaryOnly = false,
) {
  const chain = config[role];
  const providerLabel = (item: AgentCatalogModel) =>
    item.subtitle ? [item.providerLabel, item.subtitle].join(" · ") : item.providerLabel;
  const available = catalog.filter(
    (item) =>
      !hasAgentModel(config, role, item.selection) &&
      !item.providerSubProviders?.some(
        (sub) => sub.name === item.subtitle && sub.unavailableReason !== undefined,
      ),
  );
  const rows = (primaryOnly ? chain.slice(0, 1) : chain).map((model, index) => {
    const option = catalog.find(
      ({ selection }) =>
        selection.instanceId === model.instanceId && selection.model === model.model,
    );
    const effort = option?.capabilities
      ? getProviderOptionDescriptors({ caps: option.capabilities, selections: model.options }).find(
          isReasoningSelect,
        )
      : undefined;
    const effortChoices = effort
      ? selectableProviderOptionChoices(effort).map((choice) => ({
          title: choice.label,
          selected: choice.id === getProviderOptionCurrentValue(effort, model),
          change: () =>
            updateAgentModel(config, role, index, {
              ...model,
              options: [
                ...(model.options ?? []).filter((entry) => entry.id !== effort.id),
                { id: effort.id, value: choice.id },
              ],
            }),
        }))
      : [];
    return {
      key: JSON.stringify([model.instanceId, model.model]),
      label: option?.label ?? model.model,
      detail: [
        option ? providerLabel(option) : model.instanceId,
        effortChoices.find((choice) => choice.selected)?.title,
      ]
        .filter(Boolean)
        .join(" · "),
      effortChoices,
      actions: primaryOnly
        ? effortChoices
        : [
            ...effortChoices,
            ...(index > 0
              ? [
                  {
                    title: labels.up,
                    selected: false,
                    change: () => moveAgentModel(config, role, index, index - 1),
                  },
                ]
              : []),
            ...(index + 1 < chain.length
              ? [
                  {
                    title: labels.down,
                    selected: false,
                    change: () => moveAgentModel(config, role, index, index + 1),
                  },
                ]
              : []),
            {
              title: labels.remove,
              selected: false,
              change: () => updateAgentModel(config, role, index, null),
            },
          ],
    };
  });
  return {
    rows,
    choices: available.map((item) => ({
      id: item.key,
      title: item.label,
      subtitle: providerLabel(item),
      group: item.selection.instanceId,
      on: false,
    })),
    canAdd:
      (!primaryOnly || !chain.length) && chain.length < MAX_AGENT_MODELS && available.length > 0,
    pick: (index: number, key: string) => {
      const option = available.find((item) => item.key === key);
      return option ? updateAgentModel(config, role, index, option.selection) : config;
    },
  };
}

export function orchestratorSummary(
  selection: ModelSelection | null | undefined,
  providers: ReadonlyArray<ServerProvider> | undefined,
) {
  const primary = selection?.orchestration?.orchestrator[0];
  if (!primary) return null;
  const provider = providers?.find((entry) => entry.instanceId === primary.instanceId);
  const slug = provider && resolveSelectableModel(provider.driver, primary.model, provider.models);
  const model = provider?.models.find((entry) => entry.slug === slug);
  const shortName = model && resolveModelShortName(model, provider?.driver);
  const label = orchestratorDisplayName(shortName ?? model?.name ?? primary.model, model?.name);
  const effort = model?.capabilities
    ? getProviderOptionDescriptors({ caps: model.capabilities, selections: primary.options }).find(
        isReasoningSelect,
      )
    : undefined;
  const effortLabel = getProviderOptionCurrentLabel(effort, primary);
  return {
    driver: provider?.driver ?? primary.instanceId,
    iconUrl: provider?.iconUrl ?? null,
    label,
    effortLabel: includesEffortLabel(label, effortLabel) ? undefined : effortLabel,
  };
}
