import { RegistryContext, useAtomValue } from "@effect/atom-react";
import { appNames, appLabels as labels, botAppsController } from "@t3tools/client-runtime/bot-apps";
import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import type { BotApp, EnvironmentId, ThreadId } from "@t3tools/contracts";
import { useMessages } from "gt-react";
import {
  CalendarDays,
  Github,
  HardDrive,
  Mail,
  NotebookText,
  Slack,
  RefreshCw,
} from "lucide-react";
import { useContext, useState, useSyncExternalStore } from "react";
import { ensureLocalApi } from "../../localApi";
import { serverEnvironment } from "../../state/server";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";

const icons = {
  gmail: Mail,
  googlecalendar: CalendarDays,
  googledrive: HardDrive,
  notion: NotebookText,
  github: Github,
  slack: Slack,
};
const open = (url: string) => ensureLocalApi().shell.openExternal(url);
export function ConnectedApps(props: {
  environmentId: EnvironmentId;
  threadId?: ThreadId;
  only?: BotApp;
}) {
  const allowed = useAtomValue(serverEnvironment.botApps.permissionAtom(props.environmentId));
  const config = useAtomValue(serverEnvironment.configValueAtom(props.environmentId));
  return allowed && config?.environment.capabilities.botApps ? (
    <AppList key={props.environmentId + "/" + (props.threadId ?? "")} {...props} />
  ) : null;
}
function AppList({
  environmentId,
  threadId,
  only,
}: {
  environmentId: EnvironmentId;
  threadId?: ThreadId;
  only?: BotApp;
}) {
  const registry = useContext(RegistryContext);
  const m = useMessages();
  const [controller] = useState(() =>
    botAppsController(
      threadId,
      (input) =>
        runAtomCommand(
          registry,
          serverEnvironment.botApps,
          { environmentId, input },
          { reportFailure: false, reportDefect: false },
        ),
      open,
    ),
  );
  const { data, busy, error, link } = useSyncExternalStore(
    controller.subscribe,
    controller.snapshot,
  );
  const [key, setKey] = useState("");
  const [confirm, setConfirm] = useState<BotApp | null>(null);
  const { run } = controller;
  return (
    <div className="flex flex-col gap-3 px-1 py-2 text-sm">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {only ? <p className="mb-1 font-medium">{appNames[only]}</p> : null}
          <p className="text-xs leading-5 text-muted-foreground">{m(labels.sharing)}</p>
        </div>
        <Button
          size="icon-xs"
          variant="ghost"
          disabled={busy}
          aria-label={m(labels.refresh)}
          onClick={() => void run()}
        >
          <RefreshCw />
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {errorDisplayMessage(error, m) ?? m(labels.error)}
        </p>
      ) : null}
      {!data && busy ? <p>{m(labels.loading)}</p> : null}
      {data && !data.configured ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-40 flex-1">
            <Input
              aria-label={m(labels.key)}
              placeholder={m(labels.key)}
              type="password"
              autoComplete="off"
              value={key}
              onChange={(e) => setKey(e.currentTarget.value)}
            />
          </div>
          <Button
            size="sm"
            disabled={busy || !key.trim()}
            onClick={() => {
              void run({ action: "configure", key: key.trim() });
              setKey("");
            }}
          >
            {m(labels.save)}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void open("https://dashboard.composio.dev/~/project/settings/api-keys")}
          >
            {labels.composio}
          </Button>
        </div>
      ) : null}
      <div className="divide-y divide-border/50">
        {data?.apps
          .filter((row) => !only || only === row.app)
          .map(({ app, status, enabled }) => {
            const Icon = icons[app];
            return (
              <div key={app} className="flex flex-wrap items-center gap-2 py-2.5">
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-28 flex-1">
                  <div className="text-sm font-medium">{appNames[app]}</div>
                  <p
                    className={
                      status === "connected"
                        ? "text-xs text-success-foreground"
                        : "text-xs text-muted-foreground"
                    }
                  >
                    {m(labels[status])}
                  </p>
                </div>
                {confirm === app ? (
                  <>
                    <span className="text-xs">{m(labels.confirm)}</span>
                    <Button size="xs" variant="ghost" onClick={() => setConfirm(null)}>
                      {m(labels.cancel)}
                    </Button>
                    <Button
                      size="xs"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => {
                        setConfirm(null);
                        void run({ action: "disconnect", app });
                      }}
                    >
                      {m(labels.disconnect)}
                    </Button>
                  </>
                ) : (
                  <>
                    {link?.app === app ? (
                      <Button size="xs" variant="outline" onClick={() => void open(link.url)}>
                        {m(labels.open)}
                      </Button>
                    ) : null}
                    {status === "available" ? (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={!data.configured || busy || !enabled}
                        onClick={() => void run({ action: "connect", app })}
                      >
                        {m(labels.connect)}
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        variant="ghost-destructive"
                        disabled={busy}
                        onClick={() => setConfirm(app)}
                      >
                        {m(labels.disconnect)}
                      </Button>
                    )}
                    {threadId ? (
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        {m(labels.enable)}
                        <Switch
                          checked={enabled}
                          disabled={busy}
                          onCheckedChange={(value) =>
                            void run({ action: "access", app, enabled: value })
                          }
                        />
                      </label>
                    ) : null}
                  </>
                )}
              </div>
            );
          })}
      </div>
      {!only && data?.configured && data.apps.every((row) => row.status === "available") ? (
        <div>
          <Button
            size="xs"
            variant="ghost-destructive"
            disabled={busy}
            onClick={() => void run({ action: "forget" })}
          >
            {m(labels.remove)}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
