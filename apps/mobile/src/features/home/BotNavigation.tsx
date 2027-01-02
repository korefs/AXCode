import { useMessages, useGT } from "gt-react-native";
import { useMemo, useState } from "react";
import { View, Pressable, Text, ScrollView } from "react-native";
import { uuidv4 } from "../../lib/uuid";
import { useAtomValue } from "@effect/atom-react";
import { appAtomRegistry } from "../../state/atom-registry";
import { orchestrationEnvironment } from "../../state/orchestration";
import { threadEnvironment } from "../../state/threads";
import { useLinkedEnvironments } from "../../state/peerLinks";
import { useSavedEnvironmentLabels } from "../../state/use-remote-environment-registry";
import { Alert } from "react-native";
import {
  botNavigation,
  chiefLabels,
  chiefMenu,
  chooseChiefMachine,
  chiefTargetAtom,
} from "@t3tools/client-runtime/state/thread-list";
import { isThreadWorking } from "@t3tools/client-runtime/state/thread-inbox";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { BotFace } from "../../components/BotFace";
import { ListFilterMenu } from "../layout/workspace/ListFilterMenu";

export function useBotNavigation(
  threads: Parameters<typeof botNavigation>[0],
  environmentId: Parameters<typeof botNavigation>[1],
  projects: Parameters<typeof botNavigation>[2],
  searching: boolean,
  onSelect: (t: EnvironmentThreadShell) => void,
) {
  const gt = useGT();
  const m = useMessages();
  const [collapsed, setCollapsed] = useState(false);
  const [filter, setFilter] = useState("all");
  const state = useMemo(
    () => botNavigation(threads, environmentId, projects, filter, collapsed, searching, m),
    [threads, environmentId, projects, filter, collapsed, searching, m],
  );
  const labels = chiefLabels(
    state.machines,
    useSavedEnvironmentLabels(),
    useLinkedEnvironments(state.chiefs[0]?.environmentId ?? null),
  );
  const target = useAtomValue(chiefTargetAtom);
  const menu = chiefMenu(state.machines, labels, target, m);
  const controls = searching ? null : (
    <View className="gap-2 px-3 py-2">
      {state.chiefs.map(
        (t) =>
          t.botAvatar && (
            <Pressable
              key={t.environmentId}
              accessibilityRole="button"
              accessibilityLabel={t.title + " · " + gt`Chief of Staff`}
              onPress={() => onSelect(t)}
              className="items-center self-center"
            >
              <BotFace avatar={t.botAvatar} working={isThreadWorking(t)} size={44} />
              <Text className="text-sm font-medium text-foreground" numberOfLines={1}>
                ♛ {t.title}
              </Text>
            </Pressable>
          ),
      )}
      {menu.length > 0 && (
        <View className="flex-row justify-center gap-2">
          {menu.map((group) => (
            <ListFilterMenu
              key={group.id}
              label={group.label}
              accessibilityLabel={group.label}
              actions={group.children.map((item) => ({
                id: item.id,
                title: item.label,
                state: "checked" in item && item.checked ? "on" : "off",
              }))}
              onSelect={(id) =>
                void chooseChiefMachine({
                  newTransferId: uuidv4,
                  id,
                  machines: state.machines,
                  labels,
                  m,
                  registry: appAtomRegistry,
                  access: orchestrationEnvironment.botMemory,
                  update: threadEnvironment.updateMetadata,
                  open: onSelect,
                  error: (message) => Alert.alert("AxBot", message),
                  confirm: (message) =>
                    new Promise((resolve) =>
                      Alert.alert("AxBot", message, [
                        { text: gt`Cancel`, style: "cancel", onPress: () => resolve(false) },
                        { text: gt`Move`, onPress: () => resolve(true) },
                      ]),
                    ),
                })
              }
            />
          ))}
        </View>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, alignItems: "center" }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: !collapsed }}
          className="justify-center py-2"
          onPress={() => setCollapsed(!collapsed)}
        >
          <Text className="text-sm font-medium text-foreground">
            {gt`Bots`} {collapsed ? "›" : "⌄"}
          </Text>
        </Pressable>
        <ListFilterMenu
          accessibilityLabel={gt`Bot projects`}
          label={state.project ?? gt`Projects`}
          icon
          active={!!state.project}
          actions={state.projects.map((p) => ({ ...p, state: p.id === filter ? "on" : "off" }))}
          onSelect={setFilter}
        />
        <View>
          <ListFilterMenu
            accessibilityLabel={gt`Inbox`}
            label={gt`Inbox`}
            actions={state.inboxItems}
            onSelect={(id) => {
              const item = state.inbox.find((e) => e.id === id);
              if (item) onSelect(item.thread);
            }}
          />
          {state.unread && (
            <View
              pointerEvents="none"
              className="absolute right-0 top-0 size-2 rounded-full bg-blue-500"
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
  return { threads: state.threads, controls };
}
