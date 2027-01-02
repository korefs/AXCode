import { use, useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { useGT, useMessages } from "gt-react";
import type { BotExchange } from "@t3tools/contracts";
import { botExchangeLabel, DEFAULT_BOT_APPEARANCE } from "@t3tools/client-runtime/project-bots";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useQuietThreadShellSelector } from "../../state/entities";
import { useEnvironmentLabel } from "../../state/environments";
import { BotAvatar } from "../bots/BotAvatar";
import { TimelineRowCtx } from "./timelineRowContext";

export function BotMessageChip({ exchange, text }: { exchange: BotExchange; text: string }) {
  const ctx = use(TimelineRowCtx);
  const m = useMessages();
  const gt = useGT();
  const [expanded, setExpanded] = useState(false);
  const environmentId = exchange.environmentId ?? ctx.activeThreadEnvironmentId;
  const target = scopeThreadRef(environmentId, exchange.threadId);
  const title =
    useQuietThreadShellSelector(target, (shell) => shell?.title) || exchange.title || gt`Bot`;
  const avatar =
    useQuietThreadShellSelector(target, (shell) => shell?.botAvatar) ??
    exchange.avatar ??
    DEFAULT_BOT_APPEARANCE;
  const environment = useEnvironmentLabel(exchange.environmentId ?? null);
  const reachable = !exchange.environmentId || environment !== null;
  const label = m(botExchangeLabel(exchange.direction));
  const toggle = () => setExpanded((value) => !value);
  const open = () => ctx.onOpenThread(exchange.threadId, environmentId);
  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-2 py-1">
      <div className="flex max-w-full items-center rounded-full border border-border/70 bg-card/85 text-xs text-muted-foreground shadow-xs">
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={label + " " + title}
          onClick={toggle}
          className="shrink-0 cursor-pointer rounded-l-full py-2 pr-1.5 pl-3 hover:text-foreground"
        >
          {label}
        </button>
        <button
          type="button"
          aria-label={reachable ? gt`Open thread` + " · " + title : title}
          onClick={reachable ? open : toggle}
          className="flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md py-1 font-medium text-foreground underline-offset-2 hover:underline"
        >
          <span className="shrink-0">
            <BotAvatar avatar={avatar} size={18} />
          </span>
          <span className="truncate">{title}</span>
        </button>
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={label + " " + title}
          onClick={toggle}
          className="shrink-0 cursor-pointer rounded-r-full py-2 pr-2.5 pl-1.5 hover:text-foreground"
        >
          <ChevronDownIcon aria-hidden className={expanded ? "size-3.5 rotate-180" : "size-3.5"} />
        </button>
      </div>
      {expanded ? (
        <div className="w-fit max-w-full rounded-2xl border border-border/70 bg-card/90 px-4 py-3 text-sm sm:max-w-[85%]">
          <div
            dir="auto"
            className="max-h-80 overflow-y-auto whitespace-pre-wrap wrap-anywhere select-text"
          >
            {text}
          </div>
          {reachable ? (
            <button
              type="button"
              onClick={open}
              className="mt-2 cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground"
            >{gt`Open thread`}</button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
