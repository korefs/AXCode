import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import { ThreadId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { HttpClient, HttpClientResponse } from "effect/http";
import * as ServerConfig from "../config.ts";
import * as ServerSecretStore from "../auth/ServerSecretStore.ts";
import * as ConnectedApps from "./ConnectedApps.ts";

it.effect(
  "a shared app survives restart and enforces the selected account, bot exclusions and revocation",
  () => {
    const calls: string[] = [];
    let active = false;
    let large = false;
    const client = HttpClient.make((request) =>
      Effect.sync(() => {
        const path = new URL(request.url).pathname;
        const reply = (data: unknown) => HttpClientResponse.fromWeb(request, Response.json(data));
        if (path.endsWith("/tool_router/session")) {
          if (request.body._tag !== "Uint8Array") throw new Error("Missing session body");
          expect(JSON.parse(new TextDecoder().decode(request.body.body))).toMatchObject({
            toolkits: { enable: ["gmail"] },
            manage_connections: { enable_connection_removal: false },
          });
          return reply({ session_id: "session" });
        }
        if (path.endsWith("/link"))
          return reply({
            connected_account_id: "ca_mine",
            redirect_url: "https://connect.composio.dev/link/example",
          });
        if (path.endsWith("/connected_accounts"))
          return reply({
            items: [
              { id: "ca_other", toolkit: { slug: "gmail" }, status: "ACTIVE" },
              {
                id: "ca_mine",
                toolkit: { slug: "gmail" },
                status: active ? "ACTIVE" : "INITIATED",
              },
            ],
          });
        if (request.method === "DELETE") {
          expect(path).toMatch(/\/ca_mine$/);
          return reply({});
        }
        expect(path).toMatch(/\/tools\/execute\/GMAIL_FETCH_EMAILS$/);
        if (request.body._tag === "Uint8Array")
          calls.push(new TextDecoder().decode(request.body.body));
        if (large) return reply({ successful: true, data: "a".repeat(4 * 1024 * 1024) });
        return reply({ successful: true, data: { subject: "Booking" } });
      }),
    );
    const deps = Layer.merge(
      Layer.succeed(HttpClient.HttpClient, client),
      ServerSecretStore.layer.pipe(
        Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "ax-apps-" })),
      ),
    );
    return Effect.gen(function* () {
      const a = ThreadId.make("a"),
        b = ThreadId.make("b");
      const read = { app: "gmail" as const, query: "is:unread" };
      const start = yield* Effect.gen(function* () {
        const apps = yield* ConnectedApps.ConnectedApps;
        yield* apps.manage({ change: { action: "configure", key: "ak_private" } });
        const result = yield* apps.manage({
          threadId: a,
          change: { action: "connect", app: "gmail" },
        });
        expect(yield* apps.read(a, read)).toBeNull();
        return result;
      }).pipe(Effect.provide(ConnectedApps.layer));
      expect(JSON.stringify(start)).not.toContain("ak_private");
      active = true;
      const apps = yield* ConnectedApps.ConnectedApps.pipe(Effect.provide(ConnectedApps.layer));
      expect(yield* apps.read(b, read)).toContain("Booking");
      yield* apps.manage({
        threadId: b,
        change: { action: "access", app: "gmail", enabled: false },
      });
      expect((yield* apps.read(b, read).pipe(Effect.flip)).detail).toContain("disabled");
      expect(yield* apps.read(a, read)).toContain("Booking");
      yield* apps.manage({
        threadId: b,
        change: { action: "access", app: "gmail", enabled: true },
      });
      expect(yield* apps.read(b, read)).toContain("Booking");
      expect(calls).toHaveLength(3);
      for (const body of calls)
        expect(JSON.parse(body)).toMatchObject({
          connected_account_id: "ca_mine",
          arguments: { query: "is:unread" },
        });
      large = true;
      expect((yield* apps.read(b, read).pipe(Effect.flip)).detail).toContain("too large");
      yield* apps.manage({ change: { action: "disconnect", app: "gmail" } });
      expect(yield* apps.read(b, read)).toBeNull();
      expect(yield* apps.read(a, read)).toBeNull();
    }).pipe(
      Effect.provide(deps.pipe(Layer.provide(Layer.merge(NodeServices.layer, NodeCrypto.layer)))),
    );
  },
);
