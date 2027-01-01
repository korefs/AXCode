import { DEFAULT_HOSTED_APP_URL } from "@t3tools/shared/connectAuth";
import { afterEach, expect, it, vi } from "vite-plus/test";

import assetLinks from "../web/public/.well-known/assetlinks.json";

// Keep config parsing independent of local env files and build credentials.
vi.mock("../../scripts/lib/public-config.ts", () => ({
  loadRepoEnv: () => ({
    APP_VARIANT: process.env.APP_VARIANT,
    T3CODE_IOS_PERSONAL_TEAM: process.env.T3CODE_IOS_PERSONAL_TEAM,
    T3CODE_IOS_PERSONAL_TEAM_BUNDLE_ID: process.env.T3CODE_IOS_PERSONAL_TEAM_BUNDLE_ID,
    T3CODE_HOSTED_APP_URL: process.env.T3CODE_HOSTED_APP_URL,
    T3CODE_CLERK_PASSKEY_RP_DOMAINS: process.env.T3CODE_CLERK_PASSKEY_RP_DOMAINS,
  }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

async function loadConfig(variant: string | undefined, hostedUrl?: string) {
  vi.resetModules();
  vi.stubEnv("APP_VARIANT", variant);
  vi.stubEnv("T3CODE_HOSTED_APP_URL", hostedUrl);
  vi.stubEnv("T3CODE_CLERK_PASSKEY_RP_DOMAINS", hostedUrl ? "clerk.example.com" : undefined);
  return (await import("./app.config.ts")).default;
}

it("leaves app links and passkeys unclaimed without a configured host", async () => {
  const config = await loadConfig(undefined);
  expect(config.ios?.associatedDomains).toEqual([]);
  expect(config.android?.intentFilters).toEqual([]);
});

it.each(["prod"])("rejects APP_VARIANT=%j before selecting production IDs", async (value) => {
  await expect(loadConfig(value)).rejects.toThrow(
    "APP_VARIANT must be development, preview, or production.",
  );
});

it("keeps the personal iPhone build independent of the store signing team and updates", async () => {
  vi.stubEnv("T3CODE_IOS_PERSONAL_TEAM", "1");
  vi.stubEnv("T3CODE_IOS_PERSONAL_TEAM_BUNDLE_ID", "com.example.axcode");
  const config = await loadConfig("production", DEFAULT_HOSTED_APP_URL);
  expect(config.ios?.bundleIdentifier).toBe("com.example.axcode");
  expect(config.ios?.associatedDomains).toBeUndefined();
  expect(config.ios?.appleTeamId).toBeUndefined();
  expect(config.updates).toEqual({ enabled: false });
  expect(config.extra?.eas.projectId).toBeUndefined();
});

it.each([undefined, "production"])("uses release app links for APP_VARIANT=%j", async (value) => {
  const config = await loadConfig(value, DEFAULT_HOSTED_APP_URL);
  expect(config.scheme).toBe("axcode");
  expect(config.ios?.bundleIdentifier).toBe("co.axurion.axcode.ios");
  const host = new URL(DEFAULT_HOSTED_APP_URL).host;
  expect(config.ios?.associatedDomains).toEqual([
    "applinks:clerk.example.com",
    "webcredentials:clerk.example.com",
    `applinks:${host}`,
  ]);
  expect(config.android?.intentFilters?.[0]?.data).toEqual([
    { scheme: "https", host, pathPrefix: "/threads/" },
  ]);
  expect(config.android?.package).toBe("co.axurion.axcode");
  expect(assetLinks.map((link) => link.target.package_name)).toEqual([config.android?.package]);
});
