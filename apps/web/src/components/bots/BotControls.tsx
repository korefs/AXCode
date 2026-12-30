import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { useGT } from "gt-react";
import { CalendarIcon, ChevronRightIcon, MessagesSquareIcon } from "lucide-react";
import { lazy, Suspense, useImperativeHandle, useState, type Ref } from "react";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { ThreadAutomationsPanel } from "../chat/ThreadAutomationsPanel";
import { BotAvatar } from "./BotAvatar";

import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import type { ProjectBot, ServerProvider } from "@t3tools/contracts";
const Details = lazy(() => import("./BotDetails"));
const Schedule = lazy(async () => {
  const [{ SettingsScopeProvider }, { BotTasks }] = await Promise.all([
    import("../settings/SettingsScopeContext"),
    import("../settings/ScheduledTasksSettings"),
  ]);
  return {
    default: ({ thread, onClose }: { thread: EnvironmentThreadShell; onClose: () => void }) => (
      <SettingsScopeProvider
        search={{ machine: thread.environmentId }}
        onChange={() => {}}
        singleEnvironment
      >
        <BotTasks thread={thread} onClose={onClose} />
      </SettingsScopeProvider>
    ),
  };
});

export function BotRoutinesButton({
  thread,
  onManage,
}: {
  thread: EnvironmentThreadShell;
  onManage: () => void;
}) {
  const gt = useGT();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <SharedTooltipTrigger
        label={gt`Routines`}
        side="bottom"
        render={<span className="flex shrink-0" />}
      >
        <PopoverTrigger
          render={<Button size="icon-sm" variant="ghost" aria-label={gt`Routines`} />}
        >
          <CalendarIcon className="size-4" />
        </PopoverTrigger>
      </SharedTooltipTrigger>
      <PopoverPopup width="md" align="end" padding="none" aria-label={gt`Routines`}>
        <ThreadAutomationsPanel
          environmentId={thread.environmentId}
          threadId={thread.id}
          bot={{
            name: thread.title,
            onManage: () => {
              setOpen(false);
              onManage();
            },
          }}
        />
      </PopoverPopup>
    </Popover>
  );
}

export type BotControlsHandle = {
  openRoutines: () => void;
  openProfile: () => void;
};

export function BotControls({
  ref,
  thread,
  profile,
  skills,
  working,
  onFreshStart,
  logOpen,
  onToggleLog,
}: {
  ref: Ref<BotControlsHandle>;
  thread: EnvironmentThreadShell;
  profile: ProjectBot | undefined;
  skills: ServerProvider["skills"];
  working: boolean;
  onFreshStart: (() => void) | undefined;
  logOpen: boolean;
  onToggleLog: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const gt = useGT();
  useImperativeHandle(ref, () => ({
    openRoutines: () => setOpen(true),
    openProfile: () => setDetails(true),
  }));
  if (!thread.botAvatar) return null;
  return (
    <div className="@container/bot-header grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)_8.5rem] items-center gap-1">
      <div className="[-webkit-app-region:no-drag]">
        {logOpen && (
          <Button
            size="sm-pill"
            variant="glass"
            aria-label={gt`Back to chat`}
            title={gt`Back to chat`}
            onClick={onToggleLog}
          >
            <MessagesSquareIcon className="size-3.5" />
            <span className="hidden @min-[30rem]/bot-header:inline">{gt`Back to chat`}</span>
          </Button>
        )}
      </div>
      <SharedTooltipTrigger
        label={gt`Details and conversations`}
        render={
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={gt`Details and conversations`}
            className="group/bot [-webkit-app-region:no-drag] inline-flex h-8 min-w-0 max-w-full cursor-pointer @min-[28rem]/bot-header:absolute @min-[28rem]/bot-header:left-1/2 @min-[28rem]/bot-header:max-w-[min(17rem,calc(100%-19rem))] @min-[28rem]/bot-header:-translate-x-1/2 items-center justify-center gap-1.5 justify-self-center rounded-full border border-border/60 bg-foreground/[.055] px-3 text-sm font-medium hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            disabled={!profile}
            onClick={() => setDetails(true)}
          />
        }
      >
        <BotAvatar avatar={thread.botAvatar} size={21} working={working} />
        <span dir="auto" className="truncate">
          {thread.title}
        </span>
        <span className="-ms-1.5 w-0 overflow-hidden opacity-0 motion-safe:transition-all group-hover/bot:ms-0 group-hover/bot:w-3.5 group-hover/bot:opacity-100 group-focus-visible/bot:ms-0 group-focus-visible/bot:w-3.5 group-focus-visible/bot:opacity-100">
          <ChevronRightIcon className="size-3.5 text-muted-foreground" />
        </span>
      </SharedTooltipTrigger>
      {details && profile && (
        <Suspense>
          <Details
            thread={thread}
            profile={profile}
            skills={skills}
            working={working}
            onFreshStart={onFreshStart}
            onClose={() => setDetails(false)}
            onSchedule={() => setOpen(true)}
          />
        </Suspense>
      )}
      {open && (
        <Suspense>
          <Schedule thread={thread} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
