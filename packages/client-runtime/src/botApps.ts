import { BotApp, type BotAppCommand, type BotAppStatus, type ThreadId } from "@t3tools/contracts";
import { deadlineAfter, deadlineStore } from "./clock.ts";
import { msg } from "gt-i18n";
import { type AtomCommandResult, squashAtomCommandFailure } from "./state/runtime.ts";

export const appNames = {
  gmail: "Gmail",
  googlecalendar: "Google Calendar",
  googledrive: "Google Drive",
  notion: "Notion",
  slack: "Slack",
  github: "GitHub",
} satisfies Record<BotApp, string>;
export const appLabels = {
  composio: "Composio ↗",
  title: msg("Connected apps"),
  apps: msg("Apps"),
  sharing: msg(
    "All bots on this server can read connected apps, including during routines. Review the permissions requested by Composio.",
  ),
  key: msg("Composio project key"),
  save: msg("Save securely"),
  remove: msg("Remove key"),
  connect: msg("Connect"),
  disconnect: msg("Disconnect"),
  confirm: msg("Disconnect for all bots?"),
  enable: msg("Allow this bot"),
  disable: msg("Block this bot"),
  connected: msg("Connected"),
  pending: msg("Waiting for authorization"),
  expired: msg("Reconnect required"),
  unavailable: msg("Unavailable"),
  available: msg("Not connected"),
  refresh: msg("Refresh"),
  loading: msg("Loading…"),
  cancel: msg("Cancel"),
  error: msg("The environment request failed."),
  open: msg("Open sign-in page"),
};
export function noticeApp(server: string) {
  return BotApp.literals.find((app) => server === "bot-app:" + app);
}
type View = {
  data?: BotAppStatus;
  busy: boolean;
  error?: unknown;
  link?: { app: BotApp; url: string };
};
export function botAppsController(
  threadId: ThreadId | undefined,
  command: (input: BotAppCommand) => Promise<AtomCommandResult<BotAppStatus, unknown>>,
  open: (url: string) => Promise<unknown>,
) {
  let view: View = { busy: false };
  let listener: (() => void) | undefined;
  let cancelRefresh: (() => void) | undefined;
  let attempts = 0;
  function publish(next: View) {
    view = next;
    listener?.();
  }
  async function run(change?: BotAppCommand["change"]) {
    if (view.busy) return;
    cancelRefresh?.();
    cancelRefresh = undefined;
    if (change) attempts = 0;
    publish({ ...view, busy: true, error: undefined });
    const result = await command({
      ...(threadId ? { threadId } : {}),
      ...(change ? { change } : {}),
    });
    if (result._tag === "Failure") {
      publish({ ...view, busy: false, error: squashAtomCommandFailure(result) });
      return;
    }
    const { authorizationUrl, ...data } = result.value;
    const link =
      authorizationUrl && change?.action === "connect"
        ? { app: change.app, url: authorizationUrl }
        : view.link;
    publish({
      busy: false,
      data,
      ...(link && data.apps.some((a) => a.app === link.app && a.status === "pending")
        ? { link }
        : {}),
    });
    if (listener && data.apps.some((a) => a.status === "pending") && attempts++ < 30) {
      cancelRefresh = deadlineStore(deadlineAfter(4000)).subscribe(() => void run());
    }
    if (listener && authorizationUrl) await open(authorizationUrl).catch(() => false);
  }
  return {
    snapshot: () => view,
    run,
    subscribe: (callback: () => void) => {
      listener = callback;
      void run();
      return () => {
        listener = undefined;
        cancelRefresh?.();
        cancelRefresh = undefined;
      };
    },
  };
}
