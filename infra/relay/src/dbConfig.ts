import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

export const relayDatabaseProvider = Config.schema(
  Schema.Literals(["coolify", "planetscale"]),
  "RELAY_DATABASE_PROVIDER",
).pipe(Config.withDefault("planetscale"));

export const coolifyPostgresConnection = Effect.fn("relay.coolifyPostgresConnection")(function* (
  stage: string,
) {
  // A private server has no automatic per-stage branches.
  yield* Config.schema(Schema.Literal(stage), "RELAY_POSTGRES_STAGE");
  const name = "axurion_connect";
  const existing = yield* Config.option(Config.NonEmptyString("RELAY_POSTGRES_HYPERDRIVE_ID"));
  if (Option.isSome(existing)) {
    return { name, hyperdriveId: existing.value };
  }
  return {
    name,
    origin: {
      scheme: "postgresql" as const,
      serviceId: yield* Config.NonEmptyString("RELAY_POSTGRES_VPC_SERVICE_ID"),
      database: name,
      user: "axurion_relay",
      password: yield* Config.schema(
        Schema.Redacted(Schema.NonEmptyString),
        "RELAY_POSTGRES_PASSWORD",
      ),
    },
  };
});

export type RelayDatabaseMode = "shared-database" | "stage-branch";

export function relayDatabaseMode(stage: string): RelayDatabaseMode {
  return stage === "prod" ? "shared-database" : "stage-branch";
}
