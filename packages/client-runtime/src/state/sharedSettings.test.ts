import { describe, expect, it } from "@effect/vitest";
import { DEFAULT_CLIENT_SETTINGS, EnvironmentId } from "@t3tools/contracts";

import type { ProjectGroup } from "./projectGrouping.ts";
import {
  isSettingsConfigPending,
  isSettingsScopeConfigPending,
  restoreClientSettings,
} from "./sharedSettings.ts";

it("upgrades the old sidebar defaults once and respects custom rows and later opt-outs", () => {
  const { sidebarNavigationVersion: _version, ...previous } = DEFAULT_CLIENT_SETTINGS;
  const old = {
    ...previous,
    boringSidebarEnabled: false,
    environmentIdentificationMode: "artwork" as const,
  };
  const next = restoreClientSettings(old);
  expect(next.boringSidebarEnabled).toBe(true);
  expect(next.environmentIdentificationMode).toBe("none");
  expect(restoreClientSettings({ ...next, ...old }).boringSidebarEnabled).toBe(false);
  expect(
    restoreClientSettings({ ...old, sidebarRowLayout: { hidden: ["provider"] } })
      .boringSidebarEnabled,
  ).toBe(false);
});

const ready = { connection: { phase: "connected" as const }, serverConfig: {} };
const awaitingConfig = { connection: { phase: "connected" as const }, serverConfig: null };
const connecting = { connection: { phase: "connecting" as const }, serverConfig: null };
const offline = { connection: { phase: "offline" as const }, serverConfig: null };

describe("isSettingsConfigPending", () => {
  it("waits while an environment is connecting or its config is arriving, unless one is ready", () => {
    expect(isSettingsConfigPending([offline, connecting])).toBe(true);
    expect(isSettingsConfigPending([awaitingConfig])).toBe(true);
    expect(isSettingsConfigPending([connecting, ready])).toBe(false);
    expect(isSettingsConfigPending([offline])).toBe(false);
  });
});

describe("isSettingsScopeConfigPending", () => {
  const local = EnvironmentId.make("local");
  const remote = EnvironmentId.make("remote");
  const environments = [
    [local, connecting],
    [remote, ready],
  ] as const;
  const projectGroups = [
    { key: "app", members: [{ project: { environmentId: local } }] },
  ] as unknown as ProjectGroup[];

  it("a selected project waits for its own environments even when another is ready", () => {
    expect(
      isSettingsScopeConfigPending(environments, {
        selectedIds: null,
        selectedProjectKey: null,
        projectGroups,
      }),
    ).toBe(false);
    expect(
      isSettingsScopeConfigPending(environments, {
        selectedIds: null,
        selectedProjectKey: "app",
        projectGroups,
      }),
    ).toBe(true);
    expect(
      isSettingsScopeConfigPending(environments, {
        selectedIds: new Set([remote]),
        selectedProjectKey: "app",
        projectGroups,
      }),
    ).toBe(false);
  });
});
