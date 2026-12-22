import {
  type AgentRole,
  type AgentProfileDraft,
  type AgentProfilePatch,
  type AgentProfileSettings,
  agentProfileEditor,
  hasAgentModel,
  moveAgentModel,
  updateAgentModel,
} from "@t3tools/client-runtime/agent-orchestration";
import { MAX_AGENT_MODELS, type AgentOrchestration, type ModelSelection } from "@t3tools/contracts";
import { createModelSelection, pickModelSelection } from "@t3tools/shared/model";
import { T, useGT } from "gt-react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  CopyIcon,
  EllipsisIcon,
  ListChecksIcon,
  NetworkIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { type ComponentProps, useId, useState } from "react";
import { randomUUID } from "../../lib/utils";
import { isProviderInstancePickerReady } from "../../providerInstances";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogAction,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { ProviderModelPicker } from "./ProviderModelPicker";
import { TraitsPicker } from "./TraitsPicker";
import { modelPickerModelKey } from "./modelPickerKeys";

export type AgentCatalog = Pick<
  ComponentProps<typeof ProviderModelPicker>,
  | "environmentId"
  | "workspaceCwd"
  | "instanceEntries"
  | "modelOptionsByInstance"
  | "getModelDisabledReason"
>;

export function RoleModels(props: {
  catalog: AgentCatalog;
  quick?: boolean;
  role: AgentRole;
  config: AgentOrchestration;
  onChange: (next: AgentOrchestration) => void;
}) {
  const gt = useGT();
  const { role, config, catalog, onChange } = props;
  const chain = config[role];
  const title = role === "orchestrator" ? gt`Orchestrator` : gt`Executor`;
  const Icon = role === "orchestrator" ? NetworkIcon : ListChecksIcon;
  const first = catalog.instanceEntries.find(isProviderInstancePickerReady);
  const picker = (index: number, selection?: ModelSelection) => {
    const instance = catalog.instanceEntries.find(
      (entry) => entry.instanceId === selection?.instanceId,
    );
    const ready = instance && isProviderInstancePickerReady(instance);
    const instanceId = ready ? instance.instanceId : first?.instanceId;
    if (!instanceId)
      return (
        <span className="text-sm text-muted-foreground">
          {selection ? (
            gt`${{ model: selection.model }} (Unavailable)`
          ) : (
            <T>No providers available</T>
          )}
        </span>
      );
    const available =
      ready &&
      catalog.modelOptionsByInstance
        .get(instanceId)
        ?.some((option) => option.slug === selection?.model && !option.isUnavailable);
    return (
      <ProviderModelPicker
        environmentId={catalog.environmentId}
        {...(catalog.workspaceCwd ? { workspaceCwd: catalog.workspaceCwd } : {})}
        instanceEntries={catalog.instanceEntries}
        modelOptionsByInstance={catalog.modelOptionsByInstance}
        lockedProvider={null}
        activeInstanceId={instanceId}
        model={available && selection ? selection.model : ""}
        triggerClassName={
          props.quick ? "w-full max-w-none text-start" : "border-input bg-background"
        }
        triggerSuffix={
          props.quick && (
            <ChevronDownIcon className="size-3 shrink-0 text-muted-foreground" aria-hidden />
          )
        }
        {...(!selection
          ? { triggerLabel: index === 0 ? gt`Choose model` : gt`Add fallback` }
          : !available
            ? { triggerLabel: gt`${{ model: selection.model }} (Unavailable)` }
            : {})}
        getModelDisabledReason={(id, model) =>
          hasAgentModel(config, role, { instanceId: id, model }, index)
            ? gt`Already in this list`
            : (catalog.getModelDisabledReason?.(id, model) ?? null)
        }
        onInstanceModelChange={(id, model) =>
          onChange(
            updateAgentModel(config, role, index, pickModelSelection(selection ?? null, id, model)),
          )
        }
      />
    );
  };
  const traits = (index: number, selection: ModelSelection) => {
    const entry = catalog.instanceEntries.find((item) => item.instanceId === selection.instanceId);
    return (
      entry && (
        <TraitsPicker
          provider={entry.driverKind}
          instanceId={entry.instanceId}
          models={entry.models}
          model={selection.model}
          modelOptions={selection.options ?? []}
          allowPromptInjectedEffort={false}
          {...(props.quick
            ? {
                size: "xs",
                triggerClassName:
                  "w-full min-w-0 justify-start overflow-hidden text-muted-foreground",
              }
            : {})}
          onModelOptionsChange={(options) =>
            onChange(
              updateAgentModel(
                config,
                role,
                index,
                createModelSelection(entry.instanceId, selection.model, options),
              ),
            )
          }
        />
      )
    );
  };
  if (props.quick) {
    const primary = chain[0];
    return (
      <section aria-label={title} className="grid min-w-0 gap-1.5">
        <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
        <div className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-border/70 bg-background/60 p-1">
          {picker(0, primary)}
          {primary && traits(0, primary)}
        </div>
      </section>
    );
  }
  return (
    <section aria-label={title} className="grid gap-2">
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <Icon className="size-4 text-muted-foreground" aria-hidden />
        {title}
      </h3>
      <ol className="divide-y rounded-lg border">
        {chain.map((selection, index) => {
          const entry = catalog.instanceEntries.find(
            (item) => item.instanceId === selection.instanceId,
          );
          return (
            <li
              key={modelPickerModelKey(selection.instanceId, selection.model)}
              className="flex items-center gap-2 px-2.5 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="shrink-0 font-medium">
                    {index === 0 ? gt`Primary` : gt`Fallback ${{ index }}`}
                  </span>
                  <span className="truncate">{entry?.displayName ?? selection.instanceId}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {picker(index, selection)}
                  {traits(index, selection)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                {chain.length > 1 && (
                  <>
                    <Button
                      variant="ghost-muted"
                      size="icon-sm"
                      aria-label={gt`Move up`}
                      disabled={index === 0}
                      onClick={() => onChange(moveAgentModel(config, role, index, index - 1))}
                    >
                      <ArrowUpIcon />
                    </Button>
                    <Button
                      variant="ghost-muted"
                      size="icon-sm"
                      aria-label={gt`Move down`}
                      disabled={index === chain.length - 1}
                      onClick={() => onChange(moveAgentModel(config, role, index, index + 1))}
                    >
                      <ArrowDownIcon />
                    </Button>
                  </>
                )}
                <Button
                  variant="ghost-destructive"
                  size="icon-sm"
                  aria-label={gt`Remove model`}
                  onClick={() => onChange(updateAgentModel(config, role, index, null))}
                >
                  <XIcon />
                </Button>
              </div>
            </li>
          );
        })}
        {chain.length < MAX_AGENT_MODELS && (
          <li className="flex px-2.5 py-2">{picker(chain.length)}</li>
        )}
      </ol>
    </section>
  );
}

type ProfileAction = "new" | "duplicate" | "rename" | "delete";

function ProfileControls(props: {
  editor: ReturnType<typeof agentProfileEditor>;
  manage: boolean;
  onChange: (draft: AgentProfileDraft) => void;
}) {
  const gt = useGT();
  const { editor, manage, onChange } = props;
  const inputId = useId();
  const [action, setAction] = useState<ProfileAction | null>(null);
  const [name, setName] = useState("");
  const titles = {
    new: gt({ context: "agent orchestration profile" })`New profile`,
    duplicate: gt`Duplicate profile`,
    rename: gt`Rename profile`,
    delete: gt`Delete profile`,
  };
  const open = (next: ProfileAction) => {
    setName(next === "rename" ? editor.name : "");
    setAction(next);
  };
  const error = editor.nameError(name, action === "rename");
  const canSubmit = !error && (action !== "rename" || name.trim() !== editor.name);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={inputId}>
        <T>Orchestration profile</T>
      </Label>
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-36 flex-1">
          <Select
            value={editor.id}
            items={editor.profiles.map((profile) => ({ value: profile.id, label: profile.name }))}
            onValueChange={(id) => {
              if (id) onChange(editor.select(id));
            }}
          >
            <SelectTrigger id={inputId}>
              <SelectValue />
            </SelectTrigger>
            <SelectPopup alignItemWithTrigger={false}>
              {editor.profiles.map((profile) => (
                <SelectItem key={profile.id} value={profile.id}>
                  <span
                    className="block max-w-[calc(var(--anchor-width)-1.5rem)] truncate"
                    dir="auto"
                  >
                    {profile.name}
                  </span>
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>
        {manage && (
          <div className="flex items-center gap-1">
            <Button variant="outline" onClick={() => open("new")}>
              <PlusIcon />
              {titles.new}
            </Button>
            <Menu>
              <MenuTrigger
                render={
                  <Button variant="ghost-muted" size="icon" aria-label={gt`Profile options`} />
                }
              >
                <EllipsisIcon />
              </MenuTrigger>
              <MenuPopup align="end">
                <MenuItem onClick={() => open("duplicate")}>
                  <CopyIcon />
                  {titles.duplicate}
                </MenuItem>
                {editor.id !== "default" && (
                  <>
                    <MenuItem onClick={() => open("rename")}>
                      <PencilIcon />
                      {titles.rename}
                    </MenuItem>
                    <MenuItem variant="destructive" onClick={() => open("delete")}>
                      <Trash2Icon />
                      {titles.delete}
                    </MenuItem>
                  </>
                )}
              </MenuPopup>
            </Menu>
          </div>
        )}
      </div>
      {!manage && (
        <p className="text-xs text-muted-foreground">
          <T>Changes here apply only to this chat.</T>
        </p>
      )}
      {action && (
        <Dialog
          open
          onOpenChange={(next) => {
            if (!next) setAction(null);
          }}
        >
          <DialogPopup>
            <form
              className="flex min-h-0 flex-col"
              onSubmit={(event) => {
                event.preventDefault();
                if (action === "delete" || !canSubmit) return;
                onChange(
                  action === "rename"
                    ? editor.rename(name)
                    : editor.create(name, action === "duplicate"),
                );
                setAction(null);
              }}
            >
              <DialogHeader>
                <DialogTitle>{titles[action]}</DialogTitle>
                {action === "delete" && (
                  <DialogDescription>
                    {gt`Delete “${{ name: editor.name }}”? Existing chats will keep their models.`}
                  </DialogDescription>
                )}
              </DialogHeader>
              {action !== "delete" && (
                <DialogPanel>
                  <div className="grid gap-1.5">
                    <Label htmlFor={`${inputId}-name`}>
                      <T>Profile name</T>
                    </Label>
                    <Input
                      id={`${inputId}-name`}
                      autoFocus
                      dir="auto"
                      maxLength={64}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      aria-invalid={error === "duplicate"}
                    />
                    {error === "duplicate" && (
                      <p role="alert" className="text-sm text-destructive-foreground">
                        <T>This profile name is already in use.</T>
                      </p>
                    )}
                  </div>
                </DialogPanel>
              )}
              <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline" />}>
                  <T>Cancel</T>
                </DialogClose>
                {action === "delete" ? (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => {
                      onChange(editor.remove());
                      setAction(null);
                    }}
                  >
                    {titles.delete}
                  </Button>
                ) : (
                  <Button type="submit" disabled={!canSubmit}>
                    {action === "rename" ? gt`Rename` : gt`Create profile`}
                  </Button>
                )}
              </DialogFooter>
            </form>
          </DialogPopup>
        </Dialog>
      )}
    </div>
  );
}

export function disabledAgentModel(
  catalog: AgentCatalog,
  configs: ReadonlyArray<AgentOrchestration | null | undefined>,
) {
  return configs
    .flatMap((entry) => (entry ? [...entry.orchestrator, ...entry.executor] : []))
    .map((model) => catalog.getModelDisabledReason?.(model.instanceId, model.model))
    .find(Boolean);
}

export function agentExecutorAvailable(catalog: AgentCatalog, selection: ModelSelection) {
  return catalog.instanceEntries.some(
    (entry) => entry.instanceId === selection.instanceId && entry.enabled && entry.isAvailable,
  );
}

export function AgentOrchestrationDialog(
  props: AgentCatalog & {
    settings: AgentProfileSettings;
    onClose: () => void;
  } & (
      | { mode: "settings"; onSave: (patch: AgentProfilePatch) => void }
      | {
          mode: "chat";
          initialDraft?: AgentProfileDraft | null;
          selection: ModelSelection;
          onSelect: (selection: ModelSelection | null) => void;
        }
    ),
) {
  const gt = useGT();
  const [draft, setDraft] = useState<AgentProfileDraft | null>(
    props.mode === "chat" ? (props.initialDraft ?? null) : null,
  );
  const editor = agentProfileEditor({
    settings: props.settings,
    draft,
    selection: props.mode === "chat" ? props.selection : undefined,
    defaultName: gt`Default`,
    customName: gt`Custom`,
    newId: randomUUID,
  });
  const { config, apply: selection, patch } = editor;
  const setConfig = (next: AgentOrchestration) => setDraft(editor.change(next));
  const toValidate =
    props.mode === "chat"
      ? [config]
      : [
          patch?.agentOrchestration,
          ...Object.values(patch?.agentOrchestrationProfiles ?? {}).map(
            (profile) => profile?.config,
          ),
        ];
  const unavailableExecutor =
    props.mode === "chat" && selection && !agentExecutorAvailable(props, selection);
  const disabledReason = unavailableExecutor
    ? gt`Choose an available primary executor before sending.`
    : disabledAgentModel(props, toValidate);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>
            <T>Agent orchestration</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              The orchestrator answers quick questions, plans tasks and reviews results. The
              executor investigates, edits and tests. Both use the chat’s permissions.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <ProfileControls editor={editor} manage={props.mode === "settings"} onChange={setDraft} />
          <RoleModels role="orchestrator" catalog={props} config={config} onChange={setConfig} />
          <RoleModels role="executor" catalog={props} config={config} onChange={setConfig} />
          {disabledReason && (
            <p role="alert" className="text-xs text-warning-foreground">
              {disabledReason}
            </p>
          )}
        </DialogPanel>
        <DialogFooter>
          {props.mode === "chat" && editor.exit && (
            <div className="sm:me-auto">
              <Button
                variant="ghost"
                onClick={() => {
                  props.onSelect(null);
                  props.onClose();
                }}
              >
                <T>Turn off</T>
              </Button>
            </div>
          )}
          <DialogClose render={<Button variant="outline" />}>
            <T>Cancel</T>
          </DialogClose>
          <DialogAction
            disabled={Boolean(disabledReason) || (props.mode === "chat" ? !selection : !patch)}
            onClick={() => {
              if (props.mode === "settings") {
                if (patch) props.onSave(patch);
              } else if (selection) props.onSelect(selection);
              props.onClose();
            }}
          >
            {props.mode === "settings" ? gt`Save` : gt`Use in this chat`}
          </DialogAction>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
