import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { Command, Flag } from "effect/cli";

import * as ServerSecretStore from "../auth/ServerSecretStore.ts";
import * as CliState from "../cloud/CliState.ts";
import { CLOUD_LINK_REVOKED } from "../cloud/config.ts";
import { projectLocationFlags } from "./config.ts";
import {
  connectSubcommands,
  headlessFlag,
  linkEnvironmentForConnect,
  requireConnectAllowed,
  runCloudCommand,
} from "./connect.ts";
import { pairCommand } from "./pair.ts";
import { runServerCommand, serveCommand } from "./serverCommand.ts";

// The standalone beta host lives in this terminal. The inherited service manager
// installs a different runtime and owns the upstream launchd/systemd service.
const axcodeConnectCommand = Command.make("connect", {
  ...projectLocationFlags,
  headless: headlessFlag,
  resume: Flag.Boolean("resume").pipe(
    Flag.withDescription(
      "Start only an existing managed link. Never request login or restore a revoked link.",
    ),
    Flag.withDefault(false),
  ),
}).pipe(
  Command.withDescription(
    "Link this computer to Axurion Connect. Keep the terminal open while connected.",
  ),
  Command.withHandler((flags) =>
    Effect.gen(function* () {
      const linked = yield* runCloudCommand(
        flags,
        Effect.gen(function* () {
          yield* requireConnectAllowed;
          yield* Console.log("Axurion Connect");
          if (flags.resume) {
            const secrets = yield* ServerSecretStore.ServerSecretStore;
            return (
              (yield* CliState.readCliDesiredCloudLink) &&
              (yield* CliState.readCliDesiredLinkMode) === "managed" &&
              Option.isNone(yield* secrets.get(CLOUD_LINK_REVOKED))
            );
          }
          return (
            (yield* linkEnvironmentForConnect({
              headless: flags.headless,
              installRelayClient: true,
            })) !== null
          );
        }),
      );
      if (!linked) return;
      if (!flags.resume)
        yield* Console.log("✓ Authorized. Keep this terminal open. Press Ctrl+C to stop.");
      yield* runServerCommand(
        {
          baseDir: flags.baseDir,
          mode: Option.none(),
          port: Option.none(),
          host: Option.some("127.0.0.1"),
          cwd: Option.none(),
          devUrl: Option.none(),
          noBrowser: Option.some(true),
          bootstrapFd: Option.none(),
          autoBootstrapProjectFromCwd: Option.some(false),
          logWebSocketEvents: Option.none(),
          tailscaleServeEnabled: Option.some(false),
          tailscaleServePort: Option.none(),
          lan: Option.some(false),
        },
        {
          startupPresentation: "connect",
          forceAutoBootstrapProjectFromCwd: false,
          rejectRunningServer: true,
        },
      );
    }),
  ),
  Command.withSubcommands(connectSubcommands),
);

export const axcodeCommand = Command.make("axcode").pipe(
  Command.withDescription("AXCode host. Run `axcode connect` to link this computer."),
  Command.withSubcommands([axcodeConnectCommand, serveCommand, pairCommand]),
);
