import { useGT, useMessages } from "gt-react-native";
import { View, Text, Pressable } from "react-native";
import { Menu } from "../../components/ui/Menu";
import { SymbolView } from "../../components/ui/AppSymbol";
import {
  menuActionsFromAppBarItems,
  findAppBarMenuItem,
} from "../../components/ui/menuActionItems";
import { buildHomeListFilterMenuItems } from "./home-list-filter-menu";
import type { EnvironmentId } from "@t3tools/contracts";
import type {
  HomeListFilterMenuEnvironment,
  HomeListFilterMenuProject,
} from "./home-list-filter-menu";

export function ThreadListFilters(props: {
  readonly environments: ReadonlyArray<HomeListFilterMenuEnvironment>;
  readonly projects: ReadonlyArray<HomeListFilterMenuProject>;
  readonly selectedEnvironmentId: EnvironmentId | null;
  readonly selectedProjectKey: string | null;
  readonly onEnvironmentChange: (environmentId: EnvironmentId | null) => void;
  readonly onProjectChange: (projectKey: string | null) => void;
  readonly selectionActive?: boolean;
  readonly onToggleSelectionMode?: () => void;
}) {
  const gt = useGT();
  const items = buildHomeListFilterMenuItems(props, useMessages());
  const active = props.selectedEnvironmentId !== null || props.selectedProjectKey !== null;
  return (
    <View className="flex-row items-center px-4 pt-2">
      <Text
        className="flex-1 text-lg font-semibold text-foreground"
        numberOfLines={1}
      >{gt`Conversations`}</Text>
      {active && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={gt`Reset thread filters`}
          className="size-11 items-center justify-center"
          onPress={() => {
            props.onEnvironmentChange(null);
            props.onProjectChange(null);
          }}
        >
          <SymbolView name="xmark.circle.fill" size={18} tintColorClassName="accent-icon-muted" />
        </Pressable>
      )}
      <Menu
        title={gt`Filter threads`}
        actions={menuActionsFromAppBarItems(items)}
        onPressAction={({ nativeEvent }) => findAppBarMenuItem(items, nativeEvent.event)?.onPress()}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={gt`Filter threads`}
          className="size-11 items-center justify-center"
        >
          <SymbolView
            name="slider.horizontal.3"
            size={20}
            tintColorClassName={active ? "accent-primary" : "accent-icon-muted"}
          />
        </Pressable>
      </Menu>
      {props.onToggleSelectionMode && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={props.selectionActive ? gt`Cancel selection` : gt`Select threads`}
          onPress={props.onToggleSelectionMode}
          className="size-11 items-center justify-center"
        >
          <SymbolView
            name={props.selectionActive ? "checkmark.circle.fill" : "checkmark.circle"}
            size={20}
            tintColorClassName={props.selectionActive ? "accent-primary" : "accent-icon-muted"}
          />
        </Pressable>
      )}
    </View>
  );
}
