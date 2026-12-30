import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { botActivityLabel, recentBotActions } from "@t3tools/client-runtime/project-bots";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { T, useGT, useMessages } from "gt-react";
import {
  ActivityIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  CircleXIcon,
  FolderIcon,
  MessagesSquareIcon,
  ScrollTextIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "~/lib/utils";
import type { ProviderInstanceEntry } from "~/providerInstances";
import { useRightPanelStore } from "~/rightPanelStore";
import { projectedWorkEntry, type WorkLogEntry } from "~/session-logic";
import { useTimelineVisibleTurnItems } from "~/state/entities";
import { liveWorkEntryLabel } from "../chat/MessagesTimeline.logic";
import { ProviderInstanceIcon } from "../chat/ProviderInstanceIcon";
import { resolveRuntimeModeOption } from "../chat/runtimeModeConfig";
import { ThreadDetailsControl } from "../chat/ThreadDetailsControl";
import {
  THREAD_DETAILS_PANEL_CHEVRON_CLASS,
  THREAD_DETAILS_PANEL_ICON_CLASS,
  THREAD_DETAILS_PANEL_LOCKED_ROW_CLASS,
} from "../chat/threadDetailsPanelStyles";

export interface BotWorkspaceInfo {
  thread: EnvironmentThreadShell;
  provider: ProviderInstanceEntry | null;
  modelLabel: string;
  effortLabel: string | null;
  working: boolean;
  approval: boolean;
  input: boolean;
  logOpen: boolean;
  onToggleLog: () => void;
  onOpenProfile: (() => void) | undefined;
}

export function BotWorkspaceMenu({
  bot,
  project,
  machine,
  branch,
  changes,
  children,
}: {
  bot: BotWorkspaceInfo;
  project: string | undefined;
  machine: ReactNode;
  branch: ReactNode;
  changes: ReactNode;
  children: ReactNode;
}) {
  const gt = useGT();
  const m = useMessages();
  const [page, setPage] = useState<"summary" | "activity" | "project">("summary");
  const { thread, provider } = bot;
  const ref = scopeThreadRef(thread.environmentId, thread.id);
  const rows = useTimelineVisibleTurnItems(ref);
  const recent = recentBotActions(rows).map((row) => projectedWorkEntry(row, m));
  const isCurrent = (entry: WorkLogEntry) =>
    bot.working &&
    entry.toolLifecycleStatus === "inProgress" &&
    entry.runId === thread.runtime?.activeRunId;
  const active = recent.find(isCurrent);
  const status =
    active && !bot.approval && !bot.input
      ? liveWorkEntryLabel(active, undefined, true, m)
      : m(botActivityLabel(bot));
  const mode = resolveRuntimeModeOption(thread.runtimeMode, m);
  const leave = (action: () => void) => {
    useRightPanelStore.getState().setThreadPanelOpen(ref, "popover", false);
    action();
  };
  const chevron = <ChevronRightIcon aria-hidden className={THREAD_DETAILS_PANEL_CHEVRON_CLASS} />;
  const back = (title: string) => (
    <div className="border-b border-border/65 p-2">
      <ThreadDetailsControl onClick={() => setPage("summary")} aria-label={gt`Back`}>
        <ChevronLeftIcon className={THREAD_DETAILS_PANEL_ICON_CLASS} />
        <span className="truncate text-foreground">{title}</span>
      </ThreadDetailsControl>
    </div>
  );
  if (page === "project") {
    return (
      <>
        {back(project ?? gt`Project`)}
        <div className="p-2">{children}</div>
      </>
    );
  }
  if (page === "activity") {
    return (
      <>
        {back(gt`Activity log`)}
        <div className="p-2">
          {recent.map((entry) => {
            const running = isCurrent(entry);
            const Icon = running
              ? ActivityIcon
              : entry.toolLifecycleStatus === "completed"
                ? CircleCheckIcon
                : CircleXIcon;
            const label = liveWorkEntryLabel(entry, undefined, running, m);
            return (
              <div key={entry.id} className="flex min-w-0 items-center gap-2.5 px-2.5 py-2 text-sm">
                <Icon
                  aria-hidden
                  className={cn(
                    THREAD_DETAILS_PANEL_ICON_CLASS,
                    running && "text-success",
                    entry.toolLifecycleStatus === "failed" && "text-destructive",
                  )}
                />
                <div className="min-w-0">
                  <div className="truncate">{label}</div>
                  {entry.command && (
                    <div className="truncate text-xs text-muted-foreground">{entry.command}</div>
                  )}
                </div>
              </div>
            );
          })}
          <ThreadDetailsControl onClick={() => leave(bot.onToggleLog)}>
            <ScrollTextIcon className={THREAD_DETAILS_PANEL_ICON_CLASS} />
            <span className="flex-1 truncate">
              <T>View full log</T>
            </span>
            {chevron}
          </ThreadDetailsControl>
        </div>
      </>
    );
  }
  return (
    <>
      <div className="p-2">
        <ThreadDetailsControl
          multiline
          onClick={() => {
            if (bot.logOpen || recent.length === 0) leave(bot.onToggleLog);
            else setPage("activity");
          }}
        >
          {bot.logOpen ? (
            <MessagesSquareIcon className={THREAD_DETAILS_PANEL_ICON_CLASS} />
          ) : (
            <ActivityIcon
              className={cn(
                THREAD_DETAILS_PANEL_ICON_CLASS,
                bot.approval || bot.input ? "text-warning" : bot.working && "text-success",
              )}
            />
          )}
          <span className="min-w-0 flex-1 py-1.5">
            <span className="block truncate text-foreground">{status}</span>
            <span className="block truncate text-xs font-normal text-muted-foreground">
              {bot.logOpen ? gt`Back to chat` : gt`View activity log`}
            </span>
          </span>
          {chevron}
        </ThreadDetailsControl>
        <ThreadDetailsControl
          disabled={!bot.onOpenProfile}
          aria-haspopup="dialog"
          onClick={() => bot.onOpenProfile && leave(bot.onOpenProfile)}
        >
          {provider && (
            <ProviderInstanceIcon
              driverKind={provider.driverKind}
              displayName={provider.displayName}
              accentColor={provider.accentColor}
              acpRegistryAgentId={provider.acpRegistryAgentId}
              acpRegistryIconUrl={provider.acpRegistryIconUrl}
              size="compact"
              iconClassName="size-4"
            />
          )}
          <span className="min-w-0 flex-1 truncate">{bot.modelLabel}</span>
          {bot.effortLabel && (
            <span className="truncate text-xs font-normal text-muted-foreground">
              {bot.effortLabel}
            </span>
          )}
          {bot.onOpenProfile && chevron}
        </ThreadDetailsControl>
        <div
          className={cn("flex items-center", THREAD_DETAILS_PANEL_LOCKED_ROW_CLASS)}
          aria-description={mode.description}
        >
          <mode.icon className={THREAD_DETAILS_PANEL_ICON_CLASS} aria-hidden />
          <span className="truncate">{mode.label}</span>
        </div>
      </div>
      <div className="border-t border-border/65 p-2">
        {machine}
        {project && (
          <ThreadDetailsControl onClick={() => setPage("project")}>
            <FolderIcon className={THREAD_DETAILS_PANEL_ICON_CLASS} />
            <span className="min-w-0 flex-1 truncate">{project}</span>
            <span className="max-w-1/2 truncate text-xs font-normal text-muted-foreground">
              {thread.worktreePath ? gt`Worktree` : gt`Local checkout`}
            </span>
            {chevron}
          </ThreadDetailsControl>
        )}
        {branch}
        {changes}
      </div>
    </>
  );
}
