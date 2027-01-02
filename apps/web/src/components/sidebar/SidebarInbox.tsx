import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  inboxEntries,
  inboxEntry,
  inboxLabels,
  isThreadWorking,
} from "@t3tools/client-runtime/state/thread-inbox";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { useGT, useMessages } from "gt-react";
import {
  CrownIcon,
  InboxIcon,
  MessageSquareIcon,
  XIcon,
  Maximize2Icon,
  Minimize2Icon,
} from "lucide-react";
import { useState } from "react";
import { useUiStateStore } from "~/uiStateStore";
import { cn } from "~/lib/utils";
import { BotAvatar } from "../bots/BotAvatar";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { SidebarMenuButton, SidebarMenuItem } from "../ui/sidebar";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";

const keyOf = (t: EnvironmentThreadShell) => scopedThreadKey(scopeThreadRef(t.environmentId, t.id));

export function ChiefCard({
  thread,
  active,
  onOpen,
  onMenu,
}: {
  thread: EnvironmentThreadShell;
  active: boolean;
  onOpen: () => void;
  onMenu: (position: { x: number; y: number }) => void;
}) {
  const gt = useGT();
  const visit = useUiStateStore((s) => s.threadLastVisitedAtById[keyOf(thread)]);
  if (!thread.botAvatar) return null;
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      aria-label={thread.title + " · " + gt`Chief of Staff`}
      className={cn(
        "relative flex w-24 shrink-0 cursor-pointer flex-col items-center gap-1 rounded-2xl p-2 text-xs hover:bg-sidebar-row-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        active && "bg-sidebar-row-active",
      )}
      onClick={onOpen}
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu({ x: e.clientX, y: e.clientY });
      }}
    >
      <span className="relative">
        <BotAvatar avatar={thread.botAvatar} size={52} working={isThreadWorking(thread)} />
        <span className="absolute -end-1 bottom-0 grid size-4.5 place-items-center rounded-full bg-warning text-white ring-2 ring-sidebar">
          <CrownIcon className="size-3" fill="currentColor" />
        </span>
      </span>
      <span className="max-w-full truncate">{thread.title}</span>
      {inboxEntry(thread, visit)?.unread && (
        <span className="absolute end-3 top-2 size-2.5 rounded-full bg-info" />
      )}
    </button>
  );
}

export function SidebarInbox({
  threads,
  onSelect,
  projectName,
}: {
  threads: readonly EnvironmentThreadShell[];
  onSelect: (thread: EnvironmentThreadShell) => void;
  projectName: (thread: EnvironmentThreadShell) => string | null;
}) {
  const gt = useGT();
  const m = useMessages();
  const [open, setOpen] = useState(false);
  const [large, setLarge] = useState(false);
  const [limit, setLimit] = useState(50);
  const [source, setSource] = useState("all");
  const [status, setStatus] = useState("all");
  const visits = useUiStateStore((s) => s.threadLastVisitedAtById);
  const visit = (thread: EnvironmentThreadShell) => visits[keyOf(thread)];
  const unread = threads.some((t) => inboxEntry(t, visit(t))?.unread);
  const entries = open ? inboxEntries(threads, visit) : [];
  const sources = new Map([
    ["all", gt`All`],
    ["chats", gt`Chats`],
    ["bots", gt`Bots`],
  ]);
  if (open)
    for (const thread of threads) if (thread.botAvatar) sources.set(keyOf(thread), thread.title);
  const selected = sources.has(source) ? source : "all";
  const statuses = new Map([
    ["all", gt`Any status`],
    ["pending", gt`Needs attention`],
    ["unread", gt`Unread`],
    ["read", gt`Read`],
  ]);
  const visible = entries.filter(
    ({ thread, unread, pending }) =>
      (selected === "all" ||
        selected === keyOf(thread) ||
        selected === (thread.botAvatar ? "bots" : "chats")) &&
      (status === "all" ||
        (status === "pending" ? pending : status === "unread" ? unread : !unread)),
  );
  const filter = (items: Map<string, string>, value: string, set: (key: string) => void) => (
    <Select value={value} onValueChange={(v) => set(v ?? "all")}>
      <SelectTrigger aria-label={items.get("all")} className="min-w-0 flex-1">
        <SelectValue>{items.get(value) ?? items.get("all")}</SelectValue>
      </SelectTrigger>
      <SelectPopup>
        {[...items].map(([id, label]) => (
          <SelectItem key={id} value={id}>
            {label}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
  const Expand = large ? Minimize2Icon : Maximize2Icon;
  return (
    <SidebarMenuItem className="shrink-0">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <SidebarMenuButton
              size="icon"
              title={gt`Inbox`}
              aria-label={unread ? gt`Inbox · Unread` : gt`Inbox`}
            />
          }
        >
          <InboxIcon />
          {unread && (
            <span
              aria-hidden
              className="absolute end-1 top-1 size-2 rounded-full bg-info ring-2 ring-sidebar"
            />
          )}
        </PopoverTrigger>
        <PopoverPopup side="top" align="center" padding="none">
          <div
            className={cn(
              "flex max-h-[min(78dvh,var(--available-height))] max-w-[94vw] flex-col",
              large ? "w-[32rem]" : "w-84",
            )}
          >
            <div className="flex items-center gap-2 p-3">
              <InboxIcon className="size-4 text-muted-foreground" />
              <h2 className="flex-1 text-sm font-medium">{gt`Inbox`}</h2>
              <Button
                size="icon-sm"
                variant="ghost-muted"
                aria-label={large ? gt`Collapse` : gt`Expand`}
                onClick={() => setLarge(!large)}
              >
                <Expand />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost-muted"
                aria-label={gt`Close`}
                onClick={() => setOpen(false)}
              >
                <XIcon />
              </Button>
            </div>
            <div className="flex gap-2 border-y border-border px-3 py-2">
              {filter(sources, selected, setSource)}
              {filter(statuses, status, setStatus)}
            </div>
            <div className="min-h-0 overflow-y-auto p-1.5">
              {!visible.length && (
                <div className="flex flex-col items-center gap-2 px-4 py-9 text-center text-sm">
                  <InboxIcon className="size-6 text-muted-foreground" />
                  <p className="font-medium">{gt`Nothing here yet`}</p>
                  <p className="text-muted-foreground">{gt`Approvals, questions and results from bots and chats appear here.`}</p>
                </div>
              )}
              {visible.slice(0, limit).map(({ thread, status, unread }, i) => (
                <div key={keyOf(thread)}>
                  {(!i || unread !== visible[i - 1]?.unread) && (
                    <h3 className="px-2 py-2 text-xs font-medium text-muted-foreground">
                      {unread ? gt`Unread` : gt`Read`}
                    </h3>
                  )}
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    onClick={() => {
                      setOpen(false);
                      onSelect(thread);
                    }}
                  >
                    {thread.botAvatar ? (
                      <BotAvatar avatar={thread.botAvatar} size={26} />
                    ) : (
                      <MessageSquareIcon className="mx-1 size-4.5 shrink-0 text-muted-foreground" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{thread.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[projectName(thread), m(inboxLabels[status])].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {unread && <span className="size-1.5 rounded-full bg-info" />}
                  </button>
                </div>
              ))}
              {visible.length > limit && (
                <Button
                  variant="ghost-muted"
                  size="sm"
                  onClick={() => setLimit(limit + 50)}
                >{gt`Show more`}</Button>
              )}
            </div>
          </div>
        </PopoverPopup>
      </Popover>
    </SidebarMenuItem>
  );
}
