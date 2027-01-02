import { useMessages, useGT } from "gt-react-native";
import { useMemo, useState } from "react";
import { View, Pressable, Text } from "react-native";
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
  chiefMachineLabel,
  chiefMenu,
  chooseChiefMachine,
  chiefTargetAtom,
} from "@t3tools/client-runtime/state/thread-list";
import { isThreadWorking } from "@t3tools/client-runtime/state/thread-inbox";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { BotFace } from "../../components/BotFace";
import { Menu } from "../../components/ui/Menu";
import { SymbolView } from "../../components/ui/AppSymbol";

export function useBotNavigation(
  threads: Parameters<typeof botNavigation>[0],
  projects: Parameters<typeof botNavigation>[1],
  searching: boolean,
  onSelect: (t: EnvironmentThreadShell) => void,
) {
  const gt = useGT();
  const m = useMessages();
  const [collapsed, setCollapsed] = useState(false);
  const [filter, setFilter] = useState("all");
  const state = useMemo(
    () => botNavigation(threads, projects, filter, collapsed, searching, m),
    [threads, projects, filter, collapsed, searching, m],
  );
  const labels = chiefLabels(
    state.machines,
    useSavedEnvironmentLabels(),
    useLinkedEnvironments(state.chiefs[0]?.environmentId ?? null),
  );
  const target = useAtomValue(chiefTargetAtom);
  const menu = chiefMenu(state.machines, labels, target, m);
  const chief = state.chiefs[0];
  const label = chief && chiefMachineLabel(chief, labels, target, m);
  const controls = searching ? null : (
    <View className="px-4 pt-2">
      {chief?.botAvatar && (
        <View className="items-center pb-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={chief.title + " · " + gt`Chief of Staff`}
            onPress={() => onSelect(chief)}
            className="items-center gap-2"
          >
            <View>
              <BotFace avatar={chief.botAvatar} working={isThreadWorking(chief)} size={56} />
              <View className="absolute -bottom-1 -right-1 size-5 items-center justify-center rounded-full bg-amber-500">
                <Text className="text-xs text-white">♛</Text>
              </View>
            </View>
            <Text className="text-xl font-semibold text-foreground" numberOfLines={1}>
              {chief.title}
            </Text>
          </Pressable>
          {menu.length ? (
            <Menu
              title={chief.title}
              actions={menu.map((group) => ({
                id: group.id,
                title: group.label,
                displayInline: group.id === "chief:run",
                subactions: group.children.map((item) => ({
                  id: item.id,
                  title: item.label,
                  state: "checked" in item && item.checked ? ("on" as const) : ("off" as const),
                })),
              }))}
              onPressAction={({ nativeEvent: { event: id } }) =>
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
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                className="min-h-11 flex-row items-center justify-center gap-1"
              >
                <Text numberOfLines={1} className="shrink text-sm text-foreground-muted">
                  {label}
                </Text>
                <SymbolView name="chevron.down" size={12} tintColorClassName="accent-icon-muted" />
              </Pressable>
            </Menu>
          ) : (
            <Text className="py-2 text-sm text-foreground-muted" numberOfLines={1}>
              {labels.get(chief.environmentId)}
            </Text>
          )}
        </View>
      )}
      <View className="flex-row items-center">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: !collapsed }}
          className="min-h-11 flex-1 flex-row items-center gap-2"
          onPress={() => setCollapsed(!collapsed)}
        >
          <Text className="text-lg font-semibold text-foreground">{gt`Bots`}</Text>
          <SymbolView
            name={collapsed ? "chevron.right" : "chevron.down"}
            size={14}
            tintColorClassName="accent-icon-muted"
          />
        </Pressable>
        <Menu
          title={gt`Bot projects`}
          actions={state.projects.map((p) => ({ ...p, state: p.id === filter ? "on" : "off" }))}
          onPressAction={({ nativeEvent }) => setFilter(nativeEvent.event)}
        >
          <Pressable
            accessibilityLabel={gt`Bot projects`}
            accessibilityRole="button"
            className="min-h-11 min-w-11 flex-row items-center justify-center gap-1"
          >
            {state.project && (
              <Text numberOfLines={1} className="max-w-32 text-sm text-primary-text">
                {state.project}
              </Text>
            )}
            <SymbolView
              name="line.3.horizontal.decrease"
              size={20}
              tintColorClassName={state.project ? "accent-primary" : "accent-icon-muted"}
            />
          </Pressable>
        </Menu>
      </View>
    </View>
  );
  return { threads: state.threads, controls };
}
