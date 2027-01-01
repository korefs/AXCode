import { describe, expect, it } from "vite-plus/test";

import { adoptLegacyEnv, renameLegacyEnv, withLegacyEnv } from "./legacyEnv.ts";

describe("legacyEnv", () => {
  it("moves the old names and keeps a value that already has the new one", () => {
    const env = {
      PATH: "/bin",
      T3CODE_HOME: "/old",
      T3CODE_PORT: "1",
      AXCODE_PORT: "2",
      VITE_T3CODE_RELAY_URL: "https://relay.example.com",
      T3_BOOT_SERVICE_UNIT: "t3code.service",
    };
    renameLegacyEnv(env);
    expect(env).toEqual({
      PATH: "/bin",
      AXCODE_HOME: "/old",
      AXCODE_PORT: "2",
      VITE_AXCODE_RELAY_URL: "https://relay.example.com",
      AXCODE_BOOT_SERVICE_UNIT: "t3code.service",
    });
  });

  it("never takes its home from a shell that T3 Code started", () => {
    const env = { T3CODE_CLI_PATH: "/home/me/.local/bin/t3", T3CODE_HOME: "/home/me/.t3" };
    adoptLegacyEnv(env);
    expect(env).toEqual({});
  });

  it("adopts the environment of an AXCode launcher from before the rename", () => {
    const env = {
      T3CODE_CLI_PATH: "/home/me/.local/bin/axcode",
      T3CODE_HOME: "/home/me/.axcode/desktop",
    };
    adoptLegacyEnv(env);
    expect(env).toEqual({
      AXCODE_CLI_PATH: "/home/me/.local/bin/axcode",
      AXCODE_HOME: "/home/me/.axcode/desktop",
    });
  });

  it("round-trips through the names an older version reads", () => {
    const env = { AXCODE_HOME: "/data", AXCODE_SERVICE_LAUNCHER_CONTEXT: "{}" };
    const both = withLegacyEnv(env);
    expect(both).toMatchObject({ T3CODE_HOME: "/data", T3_SERVICE_LAUNCHER_CONTEXT: "{}" });
  });
});
