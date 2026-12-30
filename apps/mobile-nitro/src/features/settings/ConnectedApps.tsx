import { RegistryContext, useAtomValue } from "@effect/atom-react";
import { appNames, appLabels as labels, botAppsController } from "@t3tools/client-runtime/bot-apps";
import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import type { BotApp, EnvironmentId, ThreadId } from "@t3tools/contracts";
import { useContext, useMemo, useState, useSyncExternalStore } from "react";
import { Text, View } from "nitro-ui-renderer";
import { useMessages } from "../../i18n/messages.ts";
import { t3Platform } from "../../platform/native.ts";
import { Button } from "../../ui/Button.tsx";
import { GroupedSection } from "../../ui/Grouped.tsx";
import { promptSecret } from "../../ui/uikit.ts";
import { useTheme } from "../../ui/theme.ts";
import { serverEnvironment } from "../../state/server.ts";
const open = (url: string) => t3Platform().openURL(url);

type Props = { environmentId: EnvironmentId; threadId?: ThreadId; only?: BotApp; title?: string };
export function ConnectedApps(props: Props) {
  const allowed = useAtomValue(serverEnvironment.botApps.permissionAtom(props.environmentId));
  const config = useAtomValue(serverEnvironment.configValueAtom(props.environmentId));
  return allowed && config?.environment.capabilities.botApps ? (
    <AppList key={props.environmentId + "/" + (props.threadId ?? "")} {...props} />
  ) : null;
}
function AppList({ environmentId, threadId, only, title }: Props) {
  const registry = useContext(RegistryContext);
  const m = useMessages();
  const controller = useMemo(
    () =>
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
    [registry, environmentId, threadId],
  );
  const { data, busy, error, link } = useSyncExternalStore(
    controller.subscribe,
    controller.snapshot,
  );
  const { run } = controller;
  const [confirm, setConfirm] = useState<BotApp | null>(null);
  const theme = useTheme();
  const configure = async () => {
    const key = await promptSecret({
      title: m(labels.key),
      placeholder: m(labels.key),
      confirmText: m(labels.save),
    });
    if (key?.trim()) void run({ action: "configure", key: key.trim() });
  };
  const note = (value: string) => (
    <Text color={theme.muted} fontSize={14} numberOfLines={0}>
      {value}
    </Text>
  );
  return (
    <GroupedSection title={title ?? m(labels.title)}>
      <View layout={{ padding: 16, gap: 10 }}>
        {note(m(labels.sharing))}
        {error ? note(errorDisplayMessage(error, m) ?? m(labels.error)) : null}
        {!data && busy ? note(m(labels.loading)) : null}
        {data && !data.configured ? (
          <>
            <Button label={m(labels.key)} disabled={busy} onPress={() => void configure()} />
            <Button
              tone="text"
              label={labels.composio}
              onPress={() =>
                void open("https://dashboard.composio.dev/~/project/settings/api-keys")
              }
            />
          </>
        ) : null}
        {data?.apps
          .filter((row) => !only || row.app === only)
          .map(({ app, status, enabled }) => (
            <View key={app} layout={{ gap: 6, paddingTop: 8 }}>
              <Text color={theme.foreground} fontSize={16}>
                {appNames[app] + " · " + m(labels[status])}
              </Text>
              {link?.app === app ? (
                <Button tone="text" label={m(labels.open)} onPress={() => void open(link.url)} />
              ) : null}
              {status === "available" ? (
                <Button
                  label={m(labels.connect)}
                  tone="secondary"
                  disabled={busy || !enabled || !data.configured}
                  onPress={() => void run({ action: "connect", app })}
                />
              ) : confirm === app ? (
                <>
                  <Button
                    tone="danger"
                    label={m(labels.confirm)}
                    disabled={busy}
                    onPress={() => {
                      setConfirm(null);
                      void run({ action: "disconnect", app });
                    }}
                  />
                  <Button tone="text" label={m(labels.cancel)} onPress={() => setConfirm(null)} />
                </>
              ) : (
                <Button
                  tone="secondary"
                  label={m(labels.disconnect)}
                  disabled={busy}
                  onPress={() => setConfirm(app)}
                />
              )}
              {threadId ? (
                <Button
                  tone="text"
                  label={m(enabled ? labels.disable : labels.enable)}
                  disabled={busy}
                  onPress={() => void run({ action: "access", app, enabled: !enabled })}
                />
              ) : null}
            </View>
          ))}
        <Button tone="text" label={m(labels.refresh)} disabled={busy} onPress={() => void run()} />
        {!only && data?.configured && data.apps.every((row) => row.status === "available") ? (
          <Button
            label={m(labels.remove)}
            tone="danger"
            disabled={busy}
            onPress={() => void run({ action: "forget" })}
          />
        ) : null}
      </View>
    </GroupedSection>
  );
}
