import { describe, expect, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";

import { coolifyPostgresConnection } from "./dbConfig.ts";
import { isManagedEndpointHostname } from "./deploymentConfig.ts";

describe("managed endpoint names", () => {
  it("rejects hostnames outside the relay zone", () => {
    expect(isManagedEndpointHostname("internal.example.net", "example.com")).toBe(false);
    expect(isManagedEndpointHostname("example.com.attacker.test", "example.com")).toBe(false);
    expect(isManagedEndpointHostname("dev-julius.example.com.", "example.com")).toBe(false);
  });
});

it.effect("keeps preview deployments out of the private production database", () =>
  Effect.gen(function* () {
    for (const config of [
      { RELAY_POSTGRES_HYPERDRIVE_ID: "existing-hyperdrive" },
      { RELAY_POSTGRES_VPC_SERVICE_ID: "private-postgres", RELAY_POSTGRES_PASSWORD: "test-only" },
    ]) {
      const provider = ConfigProvider.layer(
        ConfigProvider.fromUnknown({ RELAY_POSTGRES_STAGE: "prod", ...config }),
      );
      const connection = yield* coolifyPostgresConnection("prod").pipe(Effect.provide(provider));
      expect(connection.hyperdriveId).toBe(config.RELAY_POSTGRES_HYPERDRIVE_ID);
      expect(connection.origin?.serviceId).toBe(config.RELAY_POSTGRES_VPC_SERVICE_ID);
      expect(
        yield* Effect.isFailure(coolifyPostgresConnection("pr-12")).pipe(Effect.provide(provider)),
      ).toBe(true);
    }
  }),
);
