import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { useGT } from "gt-react";
import {
  CalendarClockIcon,
  ChevronRightIcon,
  MessagesSquareIcon,
  ScrollTextIcon,
} from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Button } from "../ui/button";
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

export function BotControls({
  thread,
  profile,
  skills,
  working,
  onFreshStart,
  logOpen,
  onToggleLog,
}: {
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
  if (!thread.botAvatar) return null;
  const logLabel = logOpen ? gt`Back to chat` : gt`Activity log`;
  return (
    <div className="grid min-w-0 flex-1 grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-1">
      <div className="[-webkit-app-region:no-drag] flex w-fit items-center gap-1">
        <Button
          size="sm-pill"
          variant="glass"
          aria-label={gt`Scheduled tasks`}
          title={gt`Scheduled tasks`}
          onClick={() => setOpen(true)}
        >
          <CalendarClockIcon className="size-3.5" />
        </Button>
        <Button
          size="sm-pill"
          variant={logOpen ? "secondary" : "glass"}
          title={logLabel}
          aria-label={logLabel}
          aria-pressed={logOpen}
          onClick={onToggleLog}
        >
          {logOpen ? (
            <MessagesSquareIcon className="size-3.5" />
          ) : (
            <ScrollTextIcon className="size-3.5" />
          )}
          {logOpen && <span className="hidden sm:inline">{logLabel}</span>}
        </Button>
      </div>
      <SharedTooltipTrigger
        label={gt`Details and conversations`}
        render={
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={gt`Details and conversations`}
            className="group/bot [-webkit-app-region:no-drag] inline-flex h-8 max-w-[min(17rem,40vw)] cursor-pointer items-center justify-center gap-1.5 justify-self-center rounded-full border border-border/60 bg-foreground/[.055] px-3 text-sm font-medium hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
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
