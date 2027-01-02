import { useGT, useMessages } from "gt-react-native";
import { useMemo } from "react";
import { botInbox } from "@t3tools/client-runtime/state/thread-list";
import type { AppBarMenu } from "../../components/ui/AppBar.types";
import { steadyNavigationThreadShellsAtom } from "../../state/threads";
import { useSelectWorkspaceDetail } from "../layout/workspace/useSelectWorkspaceDetail";
import { useAtomValueWhileVisible, useHomeRouteVisible } from "./home-route-visibility";
import { useHomeListOptions } from "./home-list-options";

export function useInboxMenu(options: {
  active?: boolean;
  sidebarVisible?: boolean | undefined;
}): AppBarMenu {
  const gt = useGT();
  const m = useMessages();
  const select = useSelectWorkspaceDetail();
  const homeVisible = useHomeRouteVisible();
  const visible = options.sidebarVisible ?? homeVisible;
  const threads = useAtomValueWhileVisible(
    steadyNavigationThreadShellsAtom,
    visible && options.active !== false,
  );
  const ids = useMemo(() => new Set(threads.map((t) => t.environmentId)), [threads]);
  const {
    options: { selectedEnvironmentId },
  } = useHomeListOptions(ids);
  const state = useMemo(
    () => botInbox(threads, selectedEnvironmentId, m),
    [threads, selectedEnvironmentId, m],
  );
  return {
    title: gt`Inbox`,
    icon: state.unread ? "tray.full.fill" : "tray",
    items: state.items.map(({ id, title, thread }) => {
      return {
        id,
        title,
        disabled: !thread,
        onPress: () => {
          if (thread)
            select({
              name: "Thread",
              params: { environmentId: thread.environmentId, threadId: thread.id },
            });
        },
      };
    }),
  };
}
