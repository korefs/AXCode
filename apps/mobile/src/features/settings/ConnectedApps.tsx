import { RegistryContext, useAtomValue } from "@effect/atom-react";
import { appNames, appLabels as labels, botAppsController } from "@t3tools/client-runtime/bot-apps";
import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import type { BotApp, EnvironmentId, ThreadId } from "@t3tools/contracts";
import { useContext, useMemo, useState, useSyncExternalStore } from "react";
import { useMessages } from "gt-react-native";
import { View } from "react-native";
import { AppText as Text, AppTextInput as TextInput } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import { tryOpenExternalUrl } from "../../lib/openExternalUrl";
import { serverEnvironment } from "../../state/server";
import { SettingsSection } from "./components/SettingsSection";
const open = (url: string) => tryOpenExternalUrl(url, "provider-auth");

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
  const [key, setKey] = useState("");
  const note = (value: string) => <Text className="text-sm text-foreground-muted">{value}</Text>;
  return (
    <SettingsSection title={title ?? m(labels.title)}>
      <View className="gap-3 p-4">
        {note(m(labels.sharing))}
        {error ? note(errorDisplayMessage(error, m) ?? m(labels.error)) : null}
        {!data && busy ? note(m(labels.loading)) : null}
        {data && !data.configured ? (
          <>
            <TextInput
              placeholder={m(labels.key)}
              accessibilityLabel={m(labels.key)}
              className="rounded-lg bg-secondary p-3 text-foreground"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              value={key}
              onChangeText={setKey}
            />
            <Button
              label={m(labels.save)}
              disabled={busy || !key.trim()}
              onPress={() => {
                void run({ action: "configure", key: key.trim() });
                setKey("");
              }}
            />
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
            <View key={app} className="gap-1.5 pt-2">
              <Text className="text-base font-medium text-foreground">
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
    </SettingsSection>
  );
}
