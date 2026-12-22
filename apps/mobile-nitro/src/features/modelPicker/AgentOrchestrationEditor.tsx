import { useAtomValue } from "@effect/atom-react";
import {
  agentChainRows,
  agentProfileEditor,
  type AgentProfileDraft,
} from "@t3tools/client-runtime/agent-orchestration";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import {
  isManagedSettingPath,
  type EnvironmentId,
  type ModelSelection,
  type ProjectId,
} from "@t3tools/contracts";
import { msg } from "gt-i18n";
import { useState } from "react";
import { Text, View } from "nitro-ui-renderer";

import { useMessages } from "../../i18n/messages.ts";
import { randomUUID } from "../../platform/native.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { serverEnvironment } from "../../state/server.ts";
import { Icon } from "../../ui/Icon.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { ProviderIcon } from "./ProviderIcon.tsx";
import { MenuOverlay } from "../../ui/MenuButton.tsx";
import { useTheme } from "../../ui/theme.ts";
import { alert, confirmAlert, prompt } from "../../ui/uikit.ts";
import { ActionRow, Note } from "../settings/controls.tsx";
import {
  buildModelOptions,
  isModelSelectionUnavailable,
  type ModelOption,
} from "./modelOptions.ts";

export function AgentOrchestrationEditor(props: {
  readonly environmentId: EnvironmentId;
  readonly chat?: {
    readonly projectId: ProjectId | null;
    readonly models: ReadonlyArray<ModelOption>;
    readonly selection: ModelSelection | null;
    readonly onApply: (model: ModelSelection) => void;
  };
}) {
  const m = useMessages();
  const theme = useTheme();
  const { environmentId, chat } = props;
  const server = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const canWrite = useAtomValue(serverEnvironment.updateSettings.permissionAtom(environmentId));
  const [draft, setDraft] = useState<AgentProfileDraft | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const quick = !!chat && !advanced;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const editor = agentProfileEditor({
    draft,
    settings: server?.settings,
    selection: chat?.selection,
    defaultName: m(msg("Default")),
    customName: m(msg("Custom")),
    newId: randomUUID,
  });
  const { config, profiles, id, name: profileName, apply, exit, patch } = editor;
  const models = chat?.models ?? buildModelOptions(server, null, null);
  const blocked = chat !== undefined && isModelSelectionUnavailable(server, apply, chat.projectId);
  const editable =
    !saving &&
    (chat !== undefined ||
      (canWrite &&
        !isManagedSettingPath(server?.managedPolicy, "agentOrchestration") &&
        !isManagedSettingPath(server?.managedPolicy, "agentOrchestrationProfiles")));
  const profileActions = [
    { id: "create", title: m(msg("New profile")) },
    { id: "duplicate", title: m(msg("Duplicate profile")) },
    ...(id === "default"
      ? []
      : [
          { id: "rename", title: m(msg("Rename profile")) },
          { id: "delete", title: m(msg("Delete profile")), destructive: true },
        ]),
  ];
  const editProfile = async (actionId: string) => {
    const action = profileActions.find((entry) => entry.id === actionId);
    if (!action || !editable || chat) return;
    if (actionId === "delete") {
      const confirmed = await confirmAlert({
        title: action.title,
        message: profileName,
        confirmTitle: m(msg("Delete")),
        destructive: true,
      });
      if (confirmed) setDraft(editor.remove());
      return;
    }
    const renaming = actionId === "rename";
    const message = m(msg("Enter a name with up to 64 characters."));
    const name = await prompt({
      title: action.title,
      message,
      initialValue: renaming ? profileName : "",
      confirmText: renaming ? m(msg("Rename")) : m(msg("Create")),
    });
    if (name === undefined) return;
    const error = editor.nameError(name, renaming);
    if (error) {
      alert(
        action.title,
        error === "duplicate" ? m(msg("A profile with this name already exists.")) : message,
      );
      return;
    }
    setDraft(renaming ? editor.rename(name) : editor.create(name, actionId === "duplicate"));
  };
  const save = async () => {
    if (!editable || chat || !patch) return;
    setFailed(false);
    setSaving(true);
    const result = await runAtomCommand(appAtomRegistry, serverEnvironment.updateSettings, {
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
    <View layout={{ gap: 12, padding: 14 }}>
      {quick ? (
        <View layout={{ gap: 4 }}>
          <Text fontSize={14} fontWeight="medium" color={theme.secondary}>
            {m(msg("Profile"))}
          </Text>
          {profiles.map((profile) => {
            const model = models.find(
              (item) => item.selection.instanceId === profile.orchestrator?.instanceId,
            );
            return (
              <Pressable
                key={profile.id}
                onPress={() => setDraft(editor.select(profile.id))}
                layout={{
                  minHeight: 48,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  paddingHorizontal: 12,
                }}
                style={{ background: theme.groupedCard, cornerRadius: 12 }}
              >
                {model ? (
                  <ProviderIcon driver={model.driver} iconUrl={model.providerIconUrl} size={19} />
                ) : (
                  <Icon name="person.2" size={18} color={theme.icon} />
                )}
                <Text
                  fontSize={16}
                  fontWeight="medium"
                  numberOfLines={1}
                  color={theme.foreground}
                  layout={{ flex: 1 }}
                >
                  {profile.name}
                </Text>
                {profile.id === id && <Icon name="checkmark" color={theme.primaryText} size={16} />}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <>
          <Text fontSize={17} fontWeight="semibold" color={theme.foreground} numberOfLines={0}>
            {m(msg("Agent orchestration"))}
          </Text>
          <Note>
            {m(
              msg(
                "The orchestrator answers quick questions, plans tasks and reviews results. The executor investigates, edits and tests. Both use the chat’s permissions.",
              ),
            )}
          </Note>
          <View layout={{ gap: 4 }}>
            <Text fontSize={14} fontWeight="medium" color={theme.secondary}>
              {m(msg("Profile"))}
            </Text>
            <View
              layout={{ flexDirection: "row", alignItems: "center" }}
              style={{ background: chat ? theme.groupedCard : theme.screen, cornerRadius: 12 }}
            >
              <View
                layout={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  minHeight: 48,
                  gap: 8,
                  paddingHorizontal: 12,
                }}
              >
                <Text
                  fontSize={16}
                  fontWeight="medium"
                  color={theme.foreground}
                  numberOfLines={1}
                  layout={{ flex: 1 }}
                >
                  {profileName}
                </Text>
                <Icon name="chevron.down" size={14} color={theme.icon} />
                <MenuOverlay
                  items={profiles.map((profile) => ({
                    id: profile.id,
                    title: profile.name,
                    on: id === profile.id,
                    group: "profiles",
                  }))}
                  accessibilityTitle={[m(msg("Profile")), profileName].join(", ")}
                  onSelect={(key) => {
                    if (!saving) setDraft(editor.select(key));
                  }}
                />
              </View>
              {!chat && editable ? (
                <View
                  layout={{ width: 46, height: 46, alignItems: "center", justifyContent: "center" }}
                >
                  <Icon name="ellipsis" size={19} color={theme.icon} />
                  <MenuOverlay
                    items={profileActions.map((action) => ({
                      ...action,
                      on: false,
                      group: "edit",
                    }))}
                    accessibilityTitle={[profileName, m(msg("More options"))].join(", ")}
                    onSelect={(key) => void editProfile(key)}
                  />
                </View>
              ) : null}
            </View>
            {chat ? <Note>{m(msg("Changes only apply to this chat."))}</Note> : null}
          </View>
        </>
      )}
      {(["orchestrator", "executor"] as const).map((role) => {
        const { rows, choices, canAdd, pick } = agentChainRows(
          config,
          role,
          models,
          {
            up: m(msg("Move up")),
            down: m(msg("Move down")),
            remove: m(msg("Remove")),
          },
          quick,
        );
        const title = role === "orchestrator" ? m(msg("Orchestrator")) : m(msg("Executor"));
        const add = rows.length ? m(msg("Add fallback")) : m(msg("Choose model"));
        return (
          <View key={role} layout={{ gap: 4 }}>
            <Text fontSize={14} fontWeight="medium" color={theme.secondary}>
              {title}
            </Text>
            {rows.map((row, index) => {
              return (
                <View
                  key={row.key}
                  layout={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 10 }}
                  style={{ background: chat ? theme.groupedCard : theme.screen, cornerRadius: 12 }}
                >
                  {!quick && (
                    <Text fontSize={14} color={theme.secondary}>
                      {String(index + 1)}
                    </Text>
                  )}
                  <View layout={{ flex: 1, minHeight: 50, justifyContent: "center", gap: 2 }}>
                    <Text
                      fontSize={16}
                      fontWeight="medium"
                      color={theme.foreground}
                      numberOfLines={1}
                    >
                      {row.label}
                    </Text>
                    <Text fontSize={13} color={theme.secondary} numberOfLines={1}>
                      {row.detail}
                    </Text>
                    {editable && choices.length > 0 ? (
                      <MenuOverlay
                        items={choices}
                        accessibilityTitle={[title, row.label, row.detail].join(", ")}
                        onSelect={(key) => setDraft(editor.change(pick(index, key)))}
                      />
                    ) : null}
                  </View>
                  {editable && row.actions.length > 0 ? (
                    <View
                      layout={{
                        width: 46,
                        height: 46,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Icon name="ellipsis" size={19} color={theme.icon} />
                      <MenuOverlay
                        accessibilityTitle={[row.label, m(msg("More options"))].join(", ")}
                        items={row.actions.map((action, i) => ({
                          id: String(i),
                          title: action.title,
                          on: action.selected,
                          group: i < row.effortChoices.length ? "effort" : "edit",
                          destructive: !quick && i === row.actions.length - 1,
                        }))}
                        onSelect={(id) => {
                          const action = row.actions[Number(id)];
                          if (action) setDraft(editor.change(action.change()));
                        }}
                      />
                    </View>
                  ) : null}
                </View>
              );
            })}
            {canAdd && editable ? (
              <View
                layout={{
                  minHeight: 46,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  paddingLeft: 6,
                }}
              >
                <Icon name="plus" size={15} color={theme.primaryText} />
                <Text
                  fontSize={16}
                  fontWeight="medium"
                  color={theme.primaryText}
                  numberOfLines={0}
                  layout={{ flex: 1 }}
                >
                  {add}
                </Text>
                <MenuOverlay
                  items={choices}
                  accessibilityTitle={[title, add].join(", ")}
                  onSelect={(key) => setDraft(editor.change(pick(rows.length, key)))}
                />
              </View>
            ) : null}
          </View>
        );
      })}
      {models.length === 0 ? <Note>{m(msg("No available models"))}</Note> : null}
      {failed && patch ? <Note tone="danger">{m(msg("Could not save settings"))}</Note> : null}
      {chat ? (
        <>
          <ActionRow
            title={quick ? m(msg("Orchestration settings")) : m(msg("Back"))}
            icon={quick ? "gearshape" : "chevron.left"}
            onPress={() => setAdvanced(!advanced)}
          />
          {blocked ? <Note tone="danger">{m(msg("Model unavailable"))}</Note> : null}
          <ActionRow
            title={m(msg("Use orchestration"))}
            icon="person.2"
            disabled={!apply || blocked}
            onPress={() => {
              if (apply) chat.onApply(apply);
            }}
          />
          {exit ? (
            <ActionRow
              title={m(msg("Use executor only"))}
              icon="person"
              onPress={() => chat.onApply(exit)}
            />
          ) : null}
        </>
      ) : patch ? (
        <>
          <ActionRow
            title={m(msg("Save all changes"))}
            icon="checkmark"
            disabled={!editable}
            busy={saving}
            onPress={() => void save()}
          />
          <ActionRow
            title={m(msg("Discard changes"))}
            icon="arrow.counterclockwise"
            disabled={saving}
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
