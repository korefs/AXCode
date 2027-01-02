import "vite-plus/test/config";
// oxlint-disable-next-line effecttsgo/node-builtin-import -- tsdown embeds the server assets and Pi extension as source text.
import * as NodeFS from "node:fs";
// oxlint-disable-next-line effecttsgo/node-builtin-import -- tsdown needs the asset path when it reads this config.
import * as NodePath from "node:path";
import { defineConfig, mergeConfig } from "vite-plus";

import baseConfig from "../../vite.config.ts";
import { loadRepoEnv } from "../../scripts/lib/public-config.ts";
import { resolveTaggedSourceVersion } from "../../scripts/lib/tagged-source-version.ts";
import rootPackageJson from "../../package.json" with { type: "json" };
import packageJson from "./package.json" with { type: "json" };
import { WeightedShardSequencer } from "./src/testUtils/weightedShardSequencer.ts";

// NSIS install time tracks file count, not bytes.
import { cliAssets } from "../../scripts/lib/cli-assets.ts";
import {
  isExternalCliDependency,
  shouldBundleCliDependency,
  selectCliRuntimeExternalDependencies,
} from "../../scripts/lib/cli-external-packages.ts";

export { shouldBundleCliDependency };

const sourceDir = NodePath.join(import.meta.dirname, "src");
const serverAssets = Object.fromEntries(
  NodeFS.globSync(["**/*.raw.{html,js,mjs,cjs}", "skills/*/SKILL.md"], { cwd: sourceDir })
    .sort()
    .map((file) => [
      file.replaceAll("\\", "/"),
      NodeFS.readFileSync(NodePath.join(sourceDir, file), "utf8"),
    ]),
);

const repoEnv = loadRepoEnv();
const serverManifestPath = NodePath.join(import.meta.dirname, "package.json");
// The desktop packager passes APP_VERSION; it can equal the manifest at a commit tagged otherwise.
const buildVersion =
  process.env.APP_VERSION?.trim() ||
  resolveTaggedSourceVersion(NodePath.join(import.meta.dirname, "../.."), packageJson.version);
const cliBuildChannel = /^[^-+]+-(?:nightly|preview)\./.test(buildVersion) ? "nightly" : "latest";
// Official release workflows set the telemetry channel; local builds and forks use "dev".
const TELEMETRY_CHANNELS = ["stable", "nightly", "preview", "dev"];
const telemetryChannel = process.env.AXCODE_TELEMETRY_CHANNEL?.trim() || "dev";
if (!TELEMETRY_CHANNELS.includes(telemetryChannel)) {
  throw new Error(
    `AXCODE_TELEMETRY_CHANNEL must be one of ${TELEMETRY_CHANNELS.join(", ")}, got "${telemetryChannel}".`,
  );
}

// tsdown SEA needs one chunk (sourcemaps count) and Node >=25.7, so package separately.
// "bundle" emits the embedded CLI. "1" builds dist-exe/axcode from the bootstrap.
const axcodeOutput = process.env.AXCODE_CLI_OUT_DIR?.trim()
  ? NodePath.join(process.env.AXCODE_CLI_OUT_DIR, "axcode-cli")
  : undefined;
if (
  axcodeOutput &&
  (!repoEnv.AXCODE_CLERK_PUBLISHABLE_KEY?.startsWith("pk_live_") ||
    !repoEnv.AXCODE_CLERK_CLI_OAUTH_CLIENT_ID ||
    repoEnv.AXCODE_RELAY_URL !== "https://relay.axurion.co" ||
    repoEnv.AXCODE_HOSTED_APP_URL !== "https://app.axurion.co" ||
    process.env.AXCODE_PACK_EXE)
) {
  throw new Error("Load the AXCode release environment before building the standalone host.");
}
const packMode = process.env.AXCODE_PACK_EXE;
const packBootstrap = packMode === "1";
const packExecutable = packBootstrap || packMode === "bundle";
const cliAssetDir = process.env.AXCODE_CLI_ASSET_DIR ?? "";
if (packExecutable && !cliAssetDir) throw new Error("Build the executable with build:exe.");
const SEA_TARGETS = {
  "darwin-arm64": { platform: "darwin", arch: "arm64" },
  "darwin-x64": { platform: "darwin", arch: "x64" },
  "linux-x64": { platform: "linux", arch: "x64" },
  "win-arm64": { platform: "win", arch: "arm64" },
  "win-x64": { platform: "win", arch: "x64" },
} as const;
const packExecutableTarget = process.env.AXCODE_PACK_EXE_TARGET?.trim();
const cliNodeVersion = rootPackageJson.engines.node;
if (packExecutable && !packExecutableTarget && process.versions.node !== cliNodeVersion) {
  throw new Error(
    `Native CLI executables must be built with Node ${cliNodeVersion}; running ${process.versions.node}.`,
  );
}
if (packExecutableTarget && !Object.hasOwn(SEA_TARGETS, packExecutableTarget)) {
  throw new Error(
    `AXCODE_PACK_EXE_TARGET must be one of ${Object.keys(SEA_TARGETS).join(", ")}, got "${packExecutableTarget}".`,
  );
}
const packExecutableTargets = packExecutableTarget
  ? [
      {
        ...SEA_TARGETS[packExecutableTarget as keyof typeof SEA_TARGETS],
        nodeVersion: cliNodeVersion,
      },
    ]
  : undefined;

// The root config's `projects` route repo-root runs to package configs,
// including this one. Inheriting them would make this config a container.
const { projects: _rootTestProjects, ...baseTestConfig } = baseConfig.test ?? {};
// Workspace cache configuration is invalid on a package config.
const { run: _rootRunConfig, ...basePackageConfig } = baseConfig;

export default mergeConfig(
  { ...basePackageConfig, test: baseTestConfig },
  defineConfig({
    run: {
      tasks: {
        build: {
          command: "node scripts/cli.ts build",
          dependsOn: ["@t3tools/web#build"],
          cache: false,
        },
      },
    },
    pack: {
      plugins: [
        {
          name: "axcode:host-package",
          generateBundle() {
            if (!axcodeOutput) return;
            const dependencies: Record<string, string> = {};
            for (const name of Object.keys(
              selectCliRuntimeExternalDependencies(packageJson.dependencies),
            )) {
              const manifest = NodePath.join(
                import.meta.dirname,
                "node_modules",
                name,
                "package.json",
              );
              const installed: unknown = JSON.parse(NodeFS.readFileSync(manifest, "utf8"));
              if (
                !installed ||
                typeof installed !== "object" ||
                !("version" in installed) ||
                typeof installed.version !== "string"
              ) {
                throw new Error(`Invalid installed version of ${name}`);
              }
              dependencies[name] = installed.version;
            }
            this.emitFile({
              type: "asset",
              fileName: "package.json",
              source: JSON.stringify(
                {
                  name: "@axurion/axcode",
                  version: buildVersion,
                  private: true,
                  license: packageJson.license,
                  type: "module",
                  bin: { axcode: "bin.mjs" },
                  engines: { node: ">=24.10.0" },
                  dependencies,
                },
                null,
                2,
              ),
            });
            this.emitFile({
              type: "asset",
              fileName: "LICENSE",
              source: NodeFS.readFileSync(new URL("../../LICENSE", import.meta.url), "utf8"),
            });
          },
        },
        {
          // Every server module reads its version from this manifest import.
          name: "t3code:build-version",
          load(id) {
            if (NodePath.resolve(id) !== serverManifestPath) return;
            return {
              code: JSON.stringify({ ...packageJson, version: buildVersion }),
              moduleType: "json",
            };
          },
        },
      ],
      // SEA embeds one entry; expose the workers as hidden subcommands.
      entry: packBootstrap
        ? ["src/bin.ts"]
        : packExecutable
          ? ["src/binMain.ts"]
          : ["src/bin.ts", "src/claude-history-worker.ts"],
      outDir: packBootstrap ? "dist-exe" : packExecutable ? cliAssetDir : (axcodeOutput ?? "dist"),
      sourcemap: !packExecutable && !axcodeOutput,
      // V8 keeps every loaded module's source resident.
      minify: true,
      clean: true,
      outputOptions: {
        // One non-ASCII character makes V8 store a chunk's whole source as UTF-16.
        charset: "ascii",
        keepNames: true,
        // The SEA main can only resolve built-ins; bin.ts serves the CLI's chunks from SEA assets.
        ...(packBootstrap ? { codeSplitting: false } : {}),
      },
      ...(packBootstrap
        ? {
            exe: {
              fileName: "axcode",
              outDir: "dist-exe",
              ...(packExecutableTargets ? { targets: packExecutableTargets } : {}),
              // Node SEA useCodeCache breaks import(), which the server needs.
              seaConfig: {
                useCodeCache: false,
                // The bootstrap loads the embedded CLI with require(esm).
                execArgv: ["--require-module"],
                assets: cliAssets(cliAssetDir),
              },
            },
          }
        : {}),
      // jsonc-parser's UMD main requires its own files at runtime, which the bundle cannot follow.
      alias: { "jsonc-parser": "jsonc-parser/lib/esm/main.js" },
      deps: {
        // alwaysBundle=false has no opinion; neverBundle must retain transitive native acceleration.
        alwaysBundle: shouldBundleCliDependency,
        neverBundle: (id: string) =>
          (packBootstrap && id === "./binMain.ts") || isExternalCliDependency(id),
        onlyBundle: false,
      },
      banner: {
        js: "#!/usr/bin/env node\n",
      },
      define: {
        __AXCODE_CONNECT_CLI__: JSON.stringify(Boolean(axcodeOutput)),
        __AXCODE_SERVER_ASSETS__: JSON.stringify(serverAssets),
        __AXCODE_PI_MCP_EXTENSION__: JSON.stringify(
          NodeFS.readFileSync(
            new URL("../../packages/provider-pi/src/server/mcpExtension.ts", import.meta.url),
            "utf8",
          ),
        ),
        __AXCODE_BUILD_CHANNEL__: JSON.stringify(cliBuildChannel),
        __AXCODE_TELEMETRY_CHANNEL__: JSON.stringify(telemetryChannel),
        __AXCODE_BUILD_HOSTED_APP_URL__: JSON.stringify(
          repoEnv.AXCODE_HOSTED_APP_URL?.trim() ?? "",
        ),
        __AXCODE_BUILD_RELAY_URL__: JSON.stringify(repoEnv.AXCODE_RELAY_URL?.trim() ?? ""),
        __AXCODE_BUILD_CLERK_PUBLISHABLE_KEY__: JSON.stringify(
          repoEnv.AXCODE_CLERK_PUBLISHABLE_KEY?.trim() ?? "",
        ),
        __AXCODE_BUILD_CLERK_CLI_OAUTH_CLIENT_ID__: JSON.stringify(
          repoEnv.AXCODE_CLERK_CLI_OAUTH_CLIENT_ID?.trim() ?? "",
        ),
        __AXCODE_BUILD_RELAY_CLIENT_OTLP_TRACES_URL__: JSON.stringify(
          repoEnv.AXCODE_RELAY_CLIENT_OTLP_TRACES_URL?.trim() ?? "",
        ),
        __AXCODE_BUILD_RELAY_CLIENT_OTLP_TRACES_DATASET__: JSON.stringify(
          repoEnv.AXCODE_RELAY_CLIENT_OTLP_TRACES_DATASET?.trim() ?? "",
        ),
        __AXCODE_BUILD_RELAY_CLIENT_OTLP_TRACES_TOKEN__: JSON.stringify(
          repoEnv.AXCODE_RELAY_CLIENT_OTLP_TRACES_TOKEN?.trim() ?? "",
        ),
      },
    },
    test: {
      // Parallel sqlite/git/worktree/orchestration tests introduce load-sensitive flakes.
      fileParallelism: false,
      sequence: { sequencer: WeightedShardSequencer },
      setupFiles: [
        "./src/testUtils/gitConfig.setup.ts",
        "./src/testUtils/managedServiceEnv.setup.ts",
      ],
      hookTimeout: 120_000,
      testTimeout: 120_000,
    },
  }),
);
