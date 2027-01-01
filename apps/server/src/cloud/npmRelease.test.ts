import { expect, it } from "@effect/vitest";
import { ServerNpmReleaseError } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import { HttpClient, HttpClientResponse } from "effect/http";
import * as Result from "effect/Result";
import * as TestClock from "effect/testing/TestClock";

import * as NpmRelease from "./npmRelease.ts";

const version = "0.5.0";
const releases = "https://github.com/korefs/AXCode/releases";
const manifest = JSON.stringify({ version, axcode: { databaseMigration: 42 } });

const makeService = (respond: (url: string) => Response) => {
  const urls: string[] = [];
  return NpmRelease.make().pipe(
    Effect.provideService(
      HttpClient.HttpClient,
      HttpClient.make((request) => {
        urls.push(request.url);
        return Effect.succeed(HttpClientResponse.fromWeb(request, respond(request.url)));
      }),
    ),
    Effect.map((service) => ({ service, urls })),
  );
};

it.effect.each([
  { spec: version, url: `${releases}/download/v${version}/axcode-release.json` },
  { spec: "latest", url: `${releases}/latest/download/axcode-release.json` },
])("reads $spec from the release manifest and keeps it for a minute", ({ spec, url }) =>
  Effect.gen(function* () {
    const { service, urls } = yield* makeService(() => new Response(manifest));
    expect(yield* service.get({ spec })).toEqual({ version, databaseMigration: 42 });
    expect(yield* service.get({ spec })).toEqual({ version, databaseMigration: 42 });
    expect(urls).toEqual([url]);
    yield* TestClock.adjust("1 minute");
    yield* service.get({ spec });
    expect(urls).toEqual([url, url]);
  }),
);

it.effect("reports unpublished releases, and never looks for a nightly", () =>
  Effect.gen(function* () {
    const { service, urls } = yield* makeService(() => new Response("", { status: 404 }));
    expect(yield* service.get({ spec: "9.9.9" })).toBeNull();
    expect(yield* service.get({ spec: "nightly" })).toBeNull();
    expect(urls).toHaveLength(1);
  }),
);

it.effect.each([
  { name: "a server error", respond: () => new Response("sensitive", { status: 503 }) },
  { name: "another version's manifest", respond: () => new Response('{"version":"0.4.0"}') },
  { name: "a stalled body", respond: () => new Response(new ReadableStream()) },
])("fails on $name and retries instead of caching it", ({ respond }) =>
  Effect.gen(function* () {
    let calls = 0;
    const { service } = yield* makeService(() =>
      ++calls === 1 ? respond() : new Response(manifest),
    );
    const first = yield* service.get({ spec: version }).pipe(Effect.result, Effect.forkChild);
    yield* TestClock.adjust("15 seconds");
    const found = yield* Fiber.join(first);
    expect(Result.isFailure(found)).toBe(true);
    if (Result.isFailure(found)) {
      expect(found.failure).toBeInstanceOf(ServerNpmReleaseError);
      expect(found.failure.message).not.toContain("sensitive");
    }
    expect(yield* service.get({ spec: version })).toMatchObject({ version });
  }),
);

it.effect("rejects invalid release specs before the network", () =>
  Effect.gen(function* () {
    const { service, urls } = yield* makeService(() => new Response(manifest));
    const found = yield* service.get({ spec: "../evil" }).pipe(Effect.result);
    expect(Result.isFailure(found)).toBe(true);
    expect(urls).toEqual([]);
  }),
);
