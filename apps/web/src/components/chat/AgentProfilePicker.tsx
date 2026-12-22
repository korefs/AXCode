import {
  agentProfileEditor,
  type AgentProfileDraft,
  type AgentProfileSettings,
} from "@t3tools/client-runtime/agent-orchestration";
import type { AgentOrchestration, ModelSelection } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { CheckIcon, NetworkIcon, SettingsIcon } from "lucide-react";
import { type RefObject, useState } from "react";
import { randomUUID } from "../../lib/utils";
import { Button } from "../ui/button";
import {
  Combobox,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxSearchInput,
} from "../ui/combobox";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import {
  type AgentCatalog,
  agentExecutorAvailable,
  disabledAgentModel,
  RoleModels,
} from "./AgentOrchestrationDialog";
import { ProviderInstanceIcon } from "./ProviderInstanceIcon";

export function useAgentProfilePicker(input: {
  catalog: AgentCatalog;
  settings: AgentProfileSettings;
  selection: ModelSelection;
  onSelect: (selection: ModelSelection) => void;
  onConfigure: (draft: AgentProfileDraft | null) => void;
  onClose: () => void;
}) {
  const gt = useGT();
  const [tab, setTab] = useState<boolean | null>(null);
  const [draft, setDraft] = useState<AgentProfileDraft | null>(null);
  const { selection, catalog } = input;
  const editing = tab ?? !!selection.orchestration;
  const editorFor = (next: AgentProfileDraft | null) =>
    agentProfileEditor({
      settings: input.settings,
      draft: next,
      selection,
      defaultName: gt`Default`,
      customName: gt`Custom`,
      newId: randomUUID,
    });
  const editor = editorFor(draft);
  const problem = (candidate: typeof editor) =>
    candidate.apply && !agentExecutorAvailable(catalog, candidate.apply)
      ? gt`Choose an available primary executor before sending.`
      : disabledAgentModel(catalog, [candidate.config]);
  const update = (next: AgentProfileDraft) => {
    setDraft(next);
    const candidate = editorFor(next);
    if (candidate.apply && !problem(candidate)) input.onSelect(candidate.apply);
  };
  const changeModel = (config: AgentOrchestration) => update(editor.change(config));
  const notice =
    editing && (problem(editor) || (!editor.apply && gt`Choose a model for each role.`));
  const selected = selection.orchestration || draft ? editor.id : null;
  const settings = gt`Orchestration settings`;
  return {
    setTab,
    reset: () => {
      setDraft(null);
      setTab(null);
    },
    list: editing
      ? (ref: RefObject<HTMLInputElement | null>) => (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col border-l border-border/70 bg-muted/40">
            <Combobox<string>
              inline
              open
              autoHighlight
              items={editor.profiles.map((profile) => profile.id)}
              itemToStringLabel={(id) =>
                editor.profiles.find((profile) => profile.id === id)?.name ?? id
              }
              value={selected}
              onValueChange={(id) => {
                if (id) update(editor.select(id));
              }}
            >
              <ComboboxSearchInput
                ref={ref}
                placeholder={gt`Search profiles...`}
                onKeyDown={(event) => {
                  if (
                    event.nativeEvent.isComposing ||
                    event.shiftKey ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.altKey
                  )
                    return;
                  const field = event.currentTarget;
                  const root = field.closest("[data-model-picker-content]");
                  const target =
                    event.key === "ArrowLeft" && field.selectionStart === 0
                      ? root?.querySelector<HTMLButtonElement>("[data-orchestration-tab]")
                      : event.key === "ArrowRight" && field.selectionStart === field.value.length
                        ? root?.parentElement?.querySelector<HTMLButtonElement>(
                            "[data-model-picker-effort] button:not(:disabled)",
                          )
                        : null;
                  if (target) {
                    event.preventDefault();
                    event.stopPropagation();
                    target.focus();
                  }
                }}
              />
              <ComboboxEmpty>
                <T>No profiles found</T>
              </ComboboxEmpty>
              <ComboboxList
                aria-label={gt`Orchestration profile`}
                scrollAreaClassName="min-h-0 flex-1"
              >
                {(id: string) => {
                  const profile = editor.profiles.find((option) => option.id === id);
                  const entry = catalog.instanceEntries.find(
                    (item) => item.instanceId === profile?.orchestrator?.instanceId,
                  );
                  return (
                    <ComboboxItem key={id} value={id}>
                      {entry ? (
                        <ProviderInstanceIcon
                          driverKind={entry.driverKind}
                          displayName={entry.displayName}
                          accentColor={entry.accentColor}
                          acpRegistryAgentId={entry.acpRegistryAgentId}
                          acpRegistryIconUrl={entry.acpRegistryIconUrl}
                          size="compact"
                          iconClassName="size-4"
                        />
                      ) : (
                        <NetworkIcon className="size-4" aria-hidden />
                      )}
                      <span className="min-w-0 flex-1 truncate font-medium">{profile?.name}</span>
                      {selected === id && <CheckIcon className="size-4 text-primary" aria-hidden />}
                    </ComboboxItem>
                  );
                }}
              </ComboboxList>
            </Combobox>
          </div>
        )
      : undefined,
    panel: !editing ? null : !selected ? (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-3 text-center text-xs text-muted-foreground">
        <NetworkIcon className="size-5" aria-hidden />
        <T>Choose a profile</T>
      </div>
    ) : (
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain p-3">
        <RoleModels
          quick
          role="orchestrator"
          catalog={catalog}
          config={editor.config}
          onChange={changeModel}
        />
        <RoleModels
          quick
          role="executor"
          catalog={catalog}
          config={editor.config}
          onChange={changeModel}
        />
        {notice && (
          <p role="status" className="text-xs text-muted-foreground">
            {notice}
          </p>
        )}
      </div>
    ),
    controls: editing ? (
      <>
        {editor.exit && (
          <Button
            variant="ghost-muted"
            size="sm"
            onClick={() => {
              if (editor.exit) input.onSelect(editor.exit);
              input.onClose();
            }}
          >
            <T>Turn off</T>
          </Button>
        )}
        <div className="ms-auto">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon-sm"
                  variant="ghost-muted"
                  aria-label={settings}
                  onClick={() => input.onConfigure(draft)}
                >
                  <SettingsIcon />
                </Button>
              }
            />
            <TooltipPopup>{settings}</TooltipPopup>
          </Tooltip>
        </div>
      </>
    ) : null,
  };
}
