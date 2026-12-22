import {
  DEFAULT_SERVER_SETTINGS,
  ModelSelection,
  ProviderInstanceId,
  ServerSettingsPatch,
} from "@t3tools/contracts";
import { applyServerSettingsPatch } from "@t3tools/shared/serverSettings";
import * as Schema from "effect/Schema";
import { expect, it } from "vite-plus/test";

import {
  type AgentProfileDraft,
  agentChainRows,
  agentProfileEditor,
  moveAgentModel,
  updateAgentModel,
  withExecutorOptions,
} from "./agentOrchestration.ts";

const decodePatch = Schema.decodeUnknownSync(ServerSettingsPatch);
const encodeSelection = Schema.encodeSync(ModelSelection);
const decodeSelection = Schema.decodeSync(ModelSelection);
const planner = { instanceId: ProviderInstanceId.make("codex"), model: "planner" };
const executor = { instanceId: ProviderInstanceId.make("proxy"), model: "executor" };
const backup = { ...executor, model: "backup" };
const defaults = { orchestrator: [planner, backup], executor: [executor, backup] };
const settings = { ...DEFAULT_SERVER_SETTINGS, agentOrchestration: defaults };
const input = {
  settings,
  defaultName: "Padrão",
  customName: "Personalizado",
  newId: () => "fast",
};
const edit = (draft: AgentProfileDraft | null) => agentProfileEditor({ ...input, draft });

it("saves independent edits across profile switches and discards a new profile removed before save", () => {
  const initial = edit(null);
  expect(edit(initial.remove()).patch).toBeNull();
  expect(edit(initial.rename("Other")).patch).toBeNull();
  expect(edit(initial.create("Test")).apply).toBeNull();
  const copy = edit(initial.create(" Fast ", true));
  expect(copy.nameError("  FAST")).toBe("duplicate");
  expect(copy.nameError("padrão", true)).toBe("duplicate");
  const fast = withExecutorOptions(moveAgentModel(copy.config, "orchestrator", 1, 0), [
    { id: "effort", value: "low" },
  ]);
  const changed = edit(copy.change(fast));
  const original = edit(changed.select("default"));
  expect(original.config).toEqual({
    orchestrator: [planner, backup],
    executor: [executor, backup],
  });
  const shorter = updateAgentModel(original.config, "executor", 1, null);
  const again = edit(edit(original.change(shorter)).select("fast"));
  expect(again.config).toEqual(fast);
  expect(again.profiles.map((profile) => profile.orchestrator)).toEqual([planner, backup]);
  const renamed = edit(again.rename("Economy"));
  expect(decodePatch(renamed.patch)).toEqual({
    agentOrchestration: shorter,
    agentOrchestrationProfiles: { fast: { name: "Economy", config: fast } },
  });
  expect(edit(renamed.remove()).patch).toEqual({ agentOrchestration: shorter });
});

it("keeps fallback models out of the mobile quick picker and preserves them on replacement", () => {
  const catalog = [planner, executor, backup].map((selection) => ({
    key: selection.model,
    label: selection.model,
    providerLabel: selection.instanceId,
    capabilities: null,
    selection,
  }));
  const quick = agentChainRows(
    defaults,
    "executor",
    catalog,
    { up: "Up", down: "Down", remove: "Remove" },
    true,
  );
  expect(quick.canAdd).toBe(false);
  expect(quick.rows).toMatchObject([{ label: "executor", actions: [] }]);
  expect(quick.choices.map((choice) => choice.id)).toEqual(["planner"]);
  expect(quick.pick(0, "planner")).toEqual({ ...defaults, executor: [planner, backup] });
});

it("retains a chat's exact chains across a profile rename, replacement or deletion", () => {
  const copy = edit(edit(null).create("Fast", true));
  const saved = applyServerSettingsPatch(settings, copy.patch!);
  const chat = (draft: AgentProfileDraft | null, selection: ModelSelection | null) =>
    agentProfileEditor({ ...input, draft, settings: saved, selection });
  const chosen = chat(chat(null, null).select("fast"), null);
  const selection = decodeSelection(encodeSelection(chosen.apply!));
  expect(selection.orchestration?.profileId).toBe("fast");
  const reopened = chat(null, selection);
  expect(reopened.id).toBe("fast");
  const local = chat(reopened.change(moveAgentModel(reopened.config, "executor", 1, 0)), selection);
  expect(local.apply?.model).toBe("backup");
  expect(local.patch).toBeNull();
  expect(chat(local.select("fast"), selection).apply).toEqual(selection);
  expect(local.exit).toEqual(executor);

  const manage = agentProfileEditor({
    ...input,
    settings: saved,
    draft: { id: "fast", edits: {} },
  });
  const after = (draft: AgentProfileDraft) => {
    const { patch } = agentProfileEditor({ ...input, settings: saved, draft });
    const updated = applyServerSettingsPatch(saved, patch!);
    return agentProfileEditor({ ...input, settings: updated, draft: null, selection });
  };
  expect(after(manage.rename("Quick")).name).toBe("Quick");
  for (const next of [after(manage.change(local.config)), after(manage.remove())]) {
    expect(next.id).toBe("custom");
    expect(next.apply?.orchestration).toEqual(defaults);
    expect(next.patch).toBeNull();
  }
});
