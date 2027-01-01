import {
  ServerNpmReleaseError,
  ServerNpmReleaseInput,
  type ServerNpmRelease,
} from "@t3tools/contracts";
import { cliReleaseDatabaseMigration, cliReleaseManifestUrl } from "@t3tools/shared/cliRelease";
import * as Cache from "effect/Cache";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { HttpClient } from "effect/http";

const decodeManifest = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      version: Schema.String.check(Schema.isPattern(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/)),
      t3code: Schema.optionalKey(Schema.Unknown),
    }),
  ),
);
const decodeInput = Schema.decodeUnknownEffect(ServerNpmReleaseInput);

/** Looks releases up on GitHub. The name and its RPC predate that and stay for older clients. */
export class NpmRelease extends Context.Service<
  NpmRelease,
  {
    readonly get: (
      input: ServerNpmReleaseInput,
    ) => Effect.Effect<ServerNpmRelease | null, ServerNpmReleaseError>;
  }
>()("t3/cloud/npmRelease") {}

export const make = Effect.fn("NpmRelease.make")(function* () {
  const http = yield* HttpClient.HttpClient;
  const cache = yield* Cache.makeWith(
    Effect.fn("NpmRelease.lookup")(function* (spec: string) {
      // AXCode publishes no nightly train.
      if (spec === "nightly") return null;
      const unreachable = new ServerNpmReleaseError({
        reason: "GitHub releases could not be reached.",
      });
      const body = yield* Effect.gen(function* () {
        const response = yield* http.get(cliReleaseManifestUrl(spec));
        if (response.status === 404) return Option.none<string>();
        if (response.status < 200 || response.status >= 300) return yield* unreachable;
        return Option.some(yield* response.text);
      }).pipe(
        Effect.timeout(Duration.seconds(15)),
        Effect.mapError(() => unreachable),
      );
      if (Option.isNone(body)) return null;
      const manifest = Option.getOrUndefined(decodeManifest(body.value));
      if (manifest === undefined || (spec !== "latest" && manifest.version !== spec)) {
        return yield* new ServerNpmReleaseError({ reason: "The release metadata is invalid." });
      }
      const databaseMigration = cliReleaseDatabaseMigration(manifest);
      return {
        version: manifest.version,
        ...(databaseMigration === undefined ? {} : { databaseMigration }),
      };
    }),
    {
      capacity: 32,
      timeToLive: (exit) => (Exit.isSuccess(exit) ? Duration.minutes(1) : Duration.zero),
    },
  );
  return NpmRelease.of({
    get: Effect.fn("NpmRelease.get")(function* (input) {
      const { spec } = yield* decodeInput(input).pipe(
        Effect.mapError(
          // oxlint-disable-next-line t3code/require-error-cause -- RPC wire error with no cause field; the reason already names the invalid input
          () => new ServerNpmReleaseError({ reason: "Invalid release version or track." }),
        ),
      );
      return yield* Cache.get(cache, spec);
    }),
  });
});

export const layer = Layer.effect(NpmRelease, make());
