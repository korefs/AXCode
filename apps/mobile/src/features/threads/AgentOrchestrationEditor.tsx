import { useAtomValue } from "@effect/atom-react";
import {
  agentChainRows,
  agentProfileEditor,
  type AgentProfileDraft,
} from "@t3tools/client-runtime/agent-orchestration";
import {
  isManagedSettingPath,
  type EnvironmentId,
  type ModelSelection,
  type ProjectId,
} from "@t3tools/contracts";
import { useGT } from "gt-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { ProviderIcon } from "../../components/ProviderIcon";

import { SymbolView } from "../../components/ui/AppSymbol";
import { AppText as Text } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import * as Dialog from "../../components/ui/Dialog";
import { Menu } from "../../components/ui/Menu";
import {
  buildModelOptions,
  isModelSelectionUnavailable,
  type ModelOption,
} from "../../lib/modelOptions";
import { uuidv4 } from "../../lib/uuid";
import { serverEnvironment } from "../../state/server";
import { useAtomCommand } from "../../state/use-atom-command";

export function AgentOrchestrationEditor(props: {
  readonly environmentId: EnvironmentId;
  readonly chat?: {
    readonly projectId: ProjectId | null;
    readonly models: ReadonlyArray<ModelOption>;
    readonly selection: ModelSelection | null;
    readonly onApply: (model: ModelSelection) => void;
  };
}) {
  const gt = useGT();
  const { environmentId, chat } = props;
  const server = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const canWrite = useAtomValue(serverEnvironment.updateSettings.permissionAtom(environmentId));
  const update = useAtomCommand(serverEnvironment.updateSettings);
  const [draft, setDraft] = useState<AgentProfileDraft | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const quick = !!chat && !advanced;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const editor = agentProfileEditor({
    draft,
    settings: server?.settings,
    selection: chat?.selection,
    defaultName: gt`Default`,
    customName: gt`Custom`,
    newId: uuidv4,
  });
  const { config, profiles, id, name: profileName, apply, exit, patch } = editor;
  const models = chat?.models ?? buildModelOptions(server, null, undefined, null);
  const blocked = chat !== undefined && isModelSelectionUnavailable(server, apply, chat.projectId);
  const editable =
    !saving &&
    (chat !== undefined ||
      (canWrite &&
        !isManagedSettingPath(server?.managedPolicy, "agentOrchestration") &&
        !isManagedSettingPath(server?.managedPolicy, "agentOrchestrationProfiles")));
  const profileActions = [
    { id: "create", title: gt`New profile` },
    { id: "duplicate", title: gt`Duplicate profile` },
    ...(id === "default"
      ? []
      : [
          { id: "rename", title: gt`Rename profile` },
          { id: "delete", title: gt`Delete profile`, attributes: { destructive: true } },
        ]),
  ];
  const editProfile = (actionId: string) => {
    const action = profileActions.find((entry) => entry.id === actionId);
    if (!action || !editable || chat) return;
    if (actionId === "delete") {
      void Dialog.confirm({
        title: action.title,
        message: profileName,
        confirmText: gt`Delete`,
        destructive: true,
        onConfirm: () => setDraft(editor.remove()),
      });
      return;
    }
    const renaming = actionId === "rename";
    const message = gt`Enter a name with up to 64 characters.`;
    void Dialog.prompt({
      title: action.title,
      message,
      initialValue: renaming ? profileName : "",
      confirmText: renaming ? gt`Rename` : gt`Create`,
      onConfirm: (name) => {
        const error = editor.nameError(name, renaming);
        if (error) {
          Dialog.alert(
            action.title,
            error === "duplicate" ? gt`A profile with this name already exists.` : message,
          );
          return;
        }
        setDraft(renaming ? editor.rename(name) : editor.create(name, actionId === "duplicate"));
      },
    });
  };
  const save = async () => {
    if (!editable || chat || !patch) return;
    setFailed(false);
    setSaving(true);
    const result = await update({
      environmentId,
      input: { patch },
    });
    setSaving(false);
    if (result._tag === "Success") setDraft({ id, edits: {} });
    else setFailed(true);
  };
  if (!editable && !server?.settings.agentOrchestration && profiles.length === 1 && !draft)
    return null;
  return (
    <View className="gap-3 px-4 py-3">
      {quick ? (
        <View className="gap-1">
          <Text className="font-t3-medium text-sm text-foreground-muted">{gt`Profile`}</Text>
          {profiles.map((profile) => {
            const model = models.find(
              (item) => item.selection.instanceId === profile.orchestrator?.instanceId,
            );
            return (
              <Pressable
                key={profile.id}
                accessibilityRole="button"
                accessibilityState={{ selected: profile.id === id }}
                className="min-h-12 flex-row items-center gap-2 rounded-xl bg-subtle px-3 active:opacity-60"
                onPress={() => setDraft(editor.select(profile.id))}
              >
                {model ? (
                  <ProviderIcon
                    provider={model.providerDriver}
                    iconUrl={model.providerIconUrl}
                    size={19}
                  />
                ) : (
                  <SymbolView name="person.2" size={18} tintColorClassName="accent-icon" />
                )}
                <Text className="flex-1 font-t3-medium text-base text-foreground" numberOfLines={1}>
                  {profile.name}
                </Text>
                {profile.id === id && (
                  <SymbolView name="checkmark" size={16} tintColorClassName="accent-primary-text" />
                )}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <>
          <View className="gap-1">
            <Text className="font-t3-semibold text-base text-foreground">{gt`Agent orchestration`}</Text>
            <Text className="text-sm text-foreground-muted">
              {gt`The orchestrator answers quick questions, plans tasks and reviews results. The executor investigates, edits and tests. Both use the chat’s permissions.`}
            </Text>
          </View>
          <View className="gap-1">
            <Text className="font-t3-medium text-sm text-foreground-muted">{gt`Profile`}</Text>
            <View className="flex-row items-center rounded-xl bg-subtle">
              <View className="min-w-0 flex-1">
                <Menu
                  accessibilityLabel={[gt`Profile`, profileName].join(", ")}
                  actions={profiles.map((profile) => ({
                    id: profile.id,
                    title: profile.name,
                    state: id === profile.id ? "on" : "off",
                  }))}
                  onPressAction={({ nativeEvent }) => {
                    if (!saving) setDraft(editor.select(nativeEvent.event));
                  }}
                >
                  <View className="min-h-12 flex-row items-center gap-2 px-3">
                    <Text
                      className="min-w-0 flex-1 font-t3-medium text-base text-foreground"
                      numberOfLines={1}
                    >
                      {profileName}
                    </Text>
                    <SymbolView name="chevron.down" size={14} tintColorClassName="accent-icon" />
                  </View>
                </Menu>
              </View>
              {!chat && editable ? (
                <Menu
                  actions={profileActions}
                  accessibilityLabel={[profileName, gt`More options`].join(", ")}
                  onPressAction={({ nativeEvent }) => editProfile(nativeEvent.event)}
                >
                  <View className="size-12 items-center justify-center">
                    <SymbolView name="ellipsis" size={19} tintColorClassName="accent-icon" />
                  </View>
                </Menu>
              ) : null}
            </View>
            {chat ? (
              <Text className="text-sm text-foreground-muted">{gt`Changes only apply to this chat.`}</Text>
            ) : null}
          </View>
        </>
      )}
      {(["orchestrator", "executor"] as const).map((role) => {
        const { rows, choices, canAdd, pick } = agentChainRows(
          config,
          role,
          models,
          {
            up: gt`Move up`,
            down: gt`Move down`,
            remove: gt`Remove`,
          },
          quick,
        );
        const title = role === "orchestrator" ? gt`Orchestrator` : gt`Executor`;
        const add = rows.length ? gt`Add fallback` : gt`Choose model`;
        return (
          <View key={role} className="gap-1">
            <Text className="font-t3-medium text-sm text-foreground-muted">{title}</Text>
            {rows.map((row, index) => {
              const model = (
                <View className="min-h-12 justify-center py-1">
                  <Text className="font-t3-medium text-base text-foreground" numberOfLines={1}>
                    {row.label}
                  </Text>
                  <Text className="text-xs text-foreground-muted" numberOfLines={1}>
                    {row.detail}
                  </Text>
                </View>
              );
              return (
                <View
                  key={row.key}
                  className="flex-row items-center gap-2 rounded-xl bg-subtle pl-3"
                >
                  {!quick && <Text className="text-sm text-foreground-muted">{index + 1}</Text>}
                  <View className="min-w-0 flex-1">
                    {editable && choices.length ? (
                      <Menu
                        actions={choices}
                        accessibilityLabel={[title, row.label, row.detail].join(", ")}
                        onPressAction={({ nativeEvent }) =>
                          setDraft(editor.change(pick(index, nativeEvent.event)))
                        }
                      >
                        {model}
                      </Menu>
                    ) : (
                      model
                    )}
                  </View>
                  {editable && row.actions.length > 0 ? (
                    <Menu
                      accessibilityLabel={[row.label, gt`More options`].join(", ")}
                      actions={row.actions.map((action, i) => ({
                        id: String(i),
                        title: action.title,
                        state: action.selected ? "on" : "off",
                        attributes: { destructive: !quick && i === row.actions.length - 1 },
                      }))}
                      onPressAction={({ nativeEvent }) => {
                        const action = row.actions[Number(nativeEvent.event)];
                        if (action) setDraft(editor.change(action.change()));
                      }}
                    >
                      <View className="size-12 items-center justify-center">
                        <SymbolView name="ellipsis" size={19} tintColorClassName="accent-icon" />
                      </View>
                    </Menu>
                  ) : null}
                </View>
              );
            })}
            {canAdd && editable ? (
              <Menu
                actions={choices}
                accessibilityLabel={[title, add].join(", ")}
                onPressAction={({ nativeEvent }) =>
                  setDraft(editor.change(pick(rows.length, nativeEvent.event)))
                }
              >
                <View className="min-h-12 flex-row items-center gap-2 px-2">
                  <SymbolView name="plus" size={15} tintColorClassName="accent-primary-text" />
                  <Text className="font-t3-medium text-base text-primary-text">{add}</Text>
                </View>
              </Menu>
            ) : null}
          </View>
        );
      })}
      {models.length === 0 ? (
        <Text className="text-sm text-foreground-muted">{gt`No available models`}</Text>
      ) : null}
      {failed && patch ? (
        <Text className="text-sm text-danger-foreground">{gt`Could not save settings`}</Text>
      ) : null}
      {chat ? (
        <>
          <Button
            label={quick ? gt`Orchestration settings` : gt`Back`}
            icon={quick ? "gearshape" : "chevron.left"}
            tone="text"
            fullWidth
            onPress={() => setAdvanced(!advanced)}
          />
          {blocked ? (
            <Text className="text-sm text-danger-foreground">{gt`Model unavailable`}</Text>
          ) : null}
          <Button
            label={gt`Use orchestration`}
            icon="person.2"
            fullWidth
            tone="primary"
            disabled={!apply || blocked}
            onPress={() => {
              if (apply) chat.onApply(apply);
            }}
          />
          {exit ? (
            <Button
              label={gt`Use executor only`}
              fullWidth
              tone="text"
              onPress={() => chat.onApply(exit)}
            />
          ) : null}
        </>
      ) : patch ? (
        <>
          <Button
            label={gt`Save all changes`}
            disabled={!editable}
            loading={saving}
            fullWidth
            tone="primary"
            onPress={() => void save()}
          />
          <Button
            label={gt`Discard changes`}
            disabled={saving}
            fullWidth
            tone="text"
            onPress={() => {
              setDraft(null);
              setFailed(false);
            }}
          />
        </>
      ) : null}
    </View>
  );
}
