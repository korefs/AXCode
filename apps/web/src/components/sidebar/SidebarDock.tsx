import { useAtomValue } from "@effect/atom-react";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { botArt } from "@t3tools/client-runtime/project-bots";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { groupIconFallbacks } from "@t3tools/client-runtime/state/project-grouping";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { CheckIcon, MessagesSquareIcon, SearchIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "~/lib/utils";
import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";
import { threadEnvironment } from "~/state/threads";
import { useUiStateStore } from "~/uiStateStore";
import { ProjectFavicon } from "../ProjectFavicon";
import { resolveThreadLastVisitedAt } from "../Sidebar.logic";
import { ThreadHoverCardTrigger } from "../ThreadHoverCard";
import { Button } from "../ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { SidebarBrand } from "./SidebarChrome";
import { SidebarBotFace, resolveSidebarThreadStatus } from "./SidebarThreadRow";

type Navigate = (thread: ScopedThreadRef) => void;

function DockBot({
  thread,
  tooltip,
  active,
  onNavigate,
}: {
  thread: EnvironmentThreadShell;
  tooltip: ReactNode;
  active: boolean;
  onNavigate: Navigate;
}) {
  const gt = useGT();
  const ref = scopeThreadRef(thread.environmentId, thread.id);
  const key = scopedThreadKey(ref);
  const visited = useUiStateStore((state) => state.threadLastVisitedAtById[key]);
  const pendingSync = useAtomValue(
    threadEnvironment.pendingSyncAtom(thread.environmentId),
    (threads) => threads.has(thread.id),
  );
  const { isUnread, status, topStatus } = resolveSidebarThreadStatus(
    thread,
    resolveThreadLastVisitedAt(thread.lastVisitedAt, visited),
    null,
    gt,
  );
  if (!thread.botAvatar) return null;
  return (
    <ThreadHoverCardTrigger
      card={tooltip}
      align="center"
      render={
        <button
          type="button"
          data-sidebar-row={key}
          aria-label={thread.title}
          aria-current={active ? "page" : undefined}
          style={{ "--ax-bot-color": botArt(thread.botAvatar).fill } as CSSProperties}
          onClick={() => onNavigate(ref)}
          className={cn(
            "relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            active
              ? "bg-(--ax-bot-color)/15 before:absolute before:-start-0.5 before:h-6 before:w-0.75 before:rounded-full before:bg-(--ax-bot-color)"
              : "hover:bg-sidebar-row-hover",
          )}
        />
      }
    >
      <SidebarBotFace
        avatar={thread.botAvatar}
        size={34}
        status={status}
        topStatus={topStatus}
        isUnread={isUnread}
        pendingSync={pendingSync}
      />
    </ThreadHoverCardTrigger>
  );
}

interface DockFolder {
  group: SidebarProjectSnapshot;
  threads: readonly EnvironmentThreadShell[];
}

function DockProjectThreads({
  threads,
  routeKey,
  onNavigate,
}: {
  threads: readonly EnvironmentThreadShell[];
  routeKey: string | null;
  onNavigate: Navigate;
}) {
  return threads.map((thread) => {
    const ref = scopeThreadRef(thread.environmentId, thread.id);
    const key = scopedThreadKey(ref);
    return (
      <MenuItem
        key={key}
        onClick={() => onNavigate(ref)}
        aria-current={key === routeKey ? "page" : undefined}
      >
        <span className="truncate">{thread.title}</span>
        {key === routeKey && <CheckIcon aria-hidden className="ms-auto shrink-0" />}
      </MenuItem>
    );
  });
}

function DockProject({
  folder,
  routeKey,
  onNavigate,
}: {
  folder: DockFolder;
  routeKey: string | null;
  onNavigate: Navigate;
}) {
  const { group, threads } = folder;
  const active =
    routeKey !== null &&
    threads.some(
      (thread) => scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id)) === routeKey,
    );
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            size="icon-lg"
            variant={active ? "secondary" : "ghost"}
            aria-current={active ? "location" : undefined}
            aria-label={group.displayName}
            title={group.displayName}
          />
        }
      >
        <ProjectFavicon
          project={group}
          fallbackProjects={groupIconFallbacks(group.memberProjects, group)}
          className="size-5"
        />
      </MenuTrigger>
      <MenuPopup side="right" align="start" aria-label={group.displayName}>
        <DockProjectThreads threads={threads} routeKey={routeKey} onNavigate={onNavigate} />
      </MenuPopup>
    </Menu>
  );
}

export function SidebarDock(props: {
  bots: readonly EnvironmentThreadShell[];
  renderBotTooltip: (thread: EnvironmentThreadShell) => ReactNode;
  folders: readonly DockFolder[];
  routeKey: string | null;
  createBot: ReactNode;
  newThread: ReactNode;
  projectScope: ReactNode;
  footer: ReactNode;
  onSearch: () => void;
  onShowChats: () => void;
  onNavigate: Navigate;
}) {
  const gt = useGT();
  return (
    <div
      data-ax-dock=""
      className="mx-auto mt-(--workspace-topbar-height) mb-3 flex min-h-0 w-14 flex-1 flex-col items-center rounded-3xl border border-sidebar-border bg-sidebar/85 py-2 shadow-sm dark:bg-sidebar-control-surface/80"
    >
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-1.5 overflow-x-hidden overflow-y-auto pb-2 [scrollbar-width:none]">
        <SidebarBrand compact onBackdrop={false} />
        <SharedTooltipTrigger
          side="right"
          label={gt`Search threads`}
          render={
            <Button
              size="icon"
              variant="ghost"
              aria-label={gt`Search threads`}
              onClick={props.onSearch}
            />
          }
        >
          <SearchIcon />
        </SharedTooltipTrigger>
        {props.newThread}
        <div className="my-1 w-7 shrink-0 border-t border-sidebar-border" />
        {props.bots.map((thread) => {
          const key = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
          return (
            <DockBot
              key={key}
              thread={thread}
              tooltip={props.renderBotTooltip(thread)}
              active={key === props.routeKey}
              onNavigate={props.onNavigate}
            />
          );
        })}
        {props.createBot}
        <div className="my-1 w-7 shrink-0 border-t border-sidebar-border" />
        <SharedTooltipTrigger
          side="right"
          label={gt`Chats`}
          render={
            <Button
              size="icon"
              variant="ghost"
              aria-label={gt`Chats`}
              onClick={props.onShowChats}
            />
          }
        >
          <MessagesSquareIcon />
        </SharedTooltipTrigger>
        {props.folders.length
          ? props.folders.map((folder) => (
              <DockProject
                key={folder.group.projectKey}
                folder={folder}
                routeKey={props.routeKey}
                onNavigate={props.onNavigate}
              />
            ))
          : props.projectScope}
      </div>
      {props.footer}
    </div>
  );
}
