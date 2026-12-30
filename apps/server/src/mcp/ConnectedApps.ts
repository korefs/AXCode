import {
  BotApp,
  type BotAppCommand,
  type BotAppStatus,
  ProviderMcpSignInError,
  ThreadId,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Hex from "effect/encoding/Hex";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import * as ServerSecretStore from "../auth/ServerSecretStore.ts";

const emptySettings: Settings = { key: "", accounts: {}, blocked: {} };
const storageKey = "bot-apps-composio";
const Settings = Schema.fromJsonString(
  Schema.Struct({
    key: Schema.String,
    accounts: Schema.Record(Schema.String, Schema.String),
    blocked: Schema.Record(Schema.String, Schema.Array(ThreadId)),
  }),
);
type Settings = typeof Settings.Type;
const Accounts = Schema.Struct({
  items: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      status: Schema.String,
      toolkit: Schema.Struct({ slug: Schema.String }),
      is_disabled: Schema.optional(Schema.Boolean),
    }),
  ),
});
const Session = Schema.Struct({ session_id: Schema.String });
const Link = Schema.Struct({ redirect_url: Schema.String, connected_account_id: Schema.String });
const Json = Schema.fromJsonString(Schema.Unknown);
const decodeResponse = Schema.decodeEffect(Json);
const encodeResultData = Schema.encodeEffect(Json);
const Result = Schema.Struct({ successful: Schema.Boolean, data: Schema.Unknown });

const decodeSettings = Schema.decodeEffect(Settings);
const encodeSettings = Schema.encodeEffect(Settings);
const decodeAccounts = Schema.decodeUnknownEffect(Accounts);
const decodeSession = Schema.decodeUnknownEffect(Session);
const decodeLink = Schema.decodeUnknownEffect(Link);
const decodeResult = Schema.decodeUnknownEffect(Result);
const isSignInError = Schema.is(ProviderMcpSignInError);

export const AppRead = Schema.Struct({
  app: BotApp,
  query: Schema.optional(Schema.String.check(Schema.isMaxLength(512))),
  messageId: Schema.optional(Schema.String.check(Schema.isPattern(/^[a-zA-Z0-9_-]{1,128}$/))),
  from: Schema.optional(Schema.String.check(Schema.isMaxLength(40))),
  until: Schema.optional(Schema.String.check(Schema.isMaxLength(40))),
});
type AppRead = typeof AppRead.Type;

function operation({ app, query = "", messageId, from, until }: AppRead) {
  switch (app) {
    case "gmail":
      return messageId
        ? {
            slug: "GMAIL_FETCH_MESSAGE_BY_MESSAGE_ID",
            args: { user_id: "me", message_id: messageId, format: "full" },
          }
        : {
            slug: "GMAIL_FETCH_EMAILS",
            args: {
              user_id: "me",
              query: query || "in:inbox",
              max_results: 10,
              include_payload: false,
              verbose: false,
            },
          };
    case "googlecalendar":
      return {
        slug: "GOOGLECALENDAR_EVENTS_LIST",
        args: {
          calendarId: "primary",
          timeMin: from,
          timeMax: until,
          q: query || undefined,
          singleEvents: true,
          orderBy: "startTime",
          maxResults: 20,
        },
      };
    case "googledrive":
      return {
        slug: "GOOGLEDRIVE_FIND_FILE",
        args: { q: query || "trashed = false", page_size: 15 },
      };
    case "notion":
      return { slug: "NOTION_SEARCH_NOTION_PAGE", args: { query, page_size: 15 } };
    case "slack":
      return { slug: "SLACK_SEARCH_MESSAGES", args: { query, count: 15 } };
    case "github":
      return {
        slug: "GITHUB_SEARCH_ISSUES_AND_PULL_REQUESTS",
        args: { q: query || "involves:@me is:open", per_page: 15 },
      };
  }
}

const failure = (detail: string) => new ProviderMcpSignInError({ server: "Composio", detail });
const offline = () => failure("Could not reach Composio. Try again or check the project key.");
const storageFailure = () => failure("Could not access the server's connected app settings.");
const pending = ["INITIATED", "INITIALIZING"];

export class ConnectedApps extends Context.Service<
  ConnectedApps,
  {
    readonly manage: (input: BotAppCommand) => Effect.Effect<BotAppStatus, ProviderMcpSignInError>;
    readonly read: (
      threadId: ThreadId,
      input: AppRead,
    ) => Effect.Effect<string | null, ProviderMcpSignInError>;
  }
>()("t3/mcp/ConnectedApps") {}

const make = Effect.gen(function* () {
  const secrets = yield* ServerSecretStore.ServerSecretStore;
  const http = yield* HttpClient.HttpClient;
  const lock = yield* Semaphore.make(1);
  const load = Effect.fn("ConnectedApps.load")(function* () {
    const raw = yield* secrets.get(storageKey);
    if (Option.isNone(raw)) return emptySettings;
    return yield* decodeSettings(new TextDecoder().decode(raw.value));
  }, Effect.mapError(storageFailure));
  const save = Effect.fn("ConnectedApps.save")(function* (value: Settings) {
    const json = yield* encodeSettings(value);
    yield* secrets.set(storageKey, new TextEncoder().encode(json));
  }, Effect.mapError(storageFailure));
  const identity = Effect.fn("ConnectedApps.identity")(function* () {
    const bytes = yield* secrets
      .getOrCreateRandom("bot-apps-user", 24)
      .pipe(Effect.mapError(storageFailure));
    return "axcode_" + Hex.encode(bytes);
  });
  const request = Effect.fn("ConnectedApps.request")(function* (
    key: string,
    path: string,
    body?: object,
    remove = false,
  ) {
    const url = "https://backend.composio.dev/api/v3.1/" + path;
    const req = remove
      ? HttpClientRequest.delete(url)
      : body
        ? HttpClientRequest.post(url).pipe(HttpClientRequest.bodyJsonUnsafe(body))
        : HttpClientRequest.get(url);
    return yield* http.execute(req.pipe(HttpClientRequest.setHeader("x-api-key", key))).pipe(
      Effect.flatMap((response) => {
        if (
          remove &&
          (response.status === 404 || (response.status >= 200 && response.status < 300))
        )
          return Effect.succeed(null);
        if (response.status === 401 || response.status === 403)
          return Effect.fail(
            failure("Composio refused access. Check the project key and its permissions."),
          );
        if (response.status < 200 || response.status >= 300)
          return Effect.fail(failure("Composio request failed (HTTP " + response.status + ")."));
        let bytes = 0;
        return response.stream.pipe(
          Stream.mapEffect((chunk) => {
            bytes += chunk.byteLength;
            return bytes > 4 * 1024 * 1024
              ? Effect.fail(failure("App response too large. Try a narrower search."))
              : Effect.succeed(chunk);
          }),
          Stream.decodeText(),
          Stream.runFold(
            () => "",
            (text, chunk) => text + chunk,
          ),
          Effect.flatMap(decodeResponse),
        );
      }),
      Effect.provideService(FetchHttpClient.RequestInit, { redirect: "error" }),
      Effect.provideService(HttpClient.TracerDisabledWhen, () => true),
      Effect.provideService(HttpClient.TracerPropagationEnabled, false),
      Effect.timeout("20 seconds"),
      Effect.mapError((error) => (isSignInError(error) ? error : offline())),
    );
  });
  const accounts = Effect.fn("ConnectedApps.accounts")(function* (key: string) {
    const user = yield* identity();
    const result = yield* request(key, "connected_accounts?user_ids=" + user + "&limit=50");
    return (yield* decodeAccounts(result).pipe(Effect.mapError(offline))).items;
  });

  const update = Effect.fn("ConnectedApps.update")(function* ({
    change,
    threadId,
  }: BotAppCommand): Effect.fn.Return<BotAppStatus, ProviderMcpSignInError> {
    const saved = yield* load();
    let key = saved.key;
    const ids = { ...saved.accounts };
    const blocked = { ...saved.blocked };
    let authorizationUrl: string | undefined;
    if (change?.action === "configure" || change?.action === "forget") {
      if (Object.keys(ids).length)
        return yield* failure("Disconnect all apps before replacing the project key.");
      key = change.action === "configure" ? change.key.trim() : "";
      if (key && !/^[!-~]+$/.test(key)) return yield* failure("Invalid project key.");
    }
    if (change?.action === "access") {
      if (!threadId) return yield* failure("Choose a bot first.");
      const denied = new Set(blocked[change.app]);
      if (change.enabled) denied.delete(threadId);
      else denied.add(threadId);
      blocked[change.app] = [...denied];
      yield* save({ key, accounts: ids, blocked });
    }
    if (change?.action === "disconnect") {
      const id = ids[change.app];
      if (id) {
        // Stop local use before the remote revoke, even if the network goes away.
        delete ids[change.app];
        yield* save({ key, accounts: ids, blocked });
        yield* request(
          key,
          "connected_accounts/" + encodeURIComponent(id) + "?revoke_on_delete=true",
          undefined,
          true,
        ).pipe(
          Effect.mapError(() =>
            failure("Disconnected locally. Remove the account in Composio to finish revocation."),
          ),
        );
      }
    }
    const inventory =
      key && (Object.keys(ids).length || change?.action === "configure")
        ? yield* accounts(key).pipe(
            Effect.catch((err) =>
              change?.action === "configure" ? Effect.fail(err) : Effect.succeed(null),
            ),
          )
        : [];
    const state = (app: BotApp) => {
      if (!ids[app]) return "available";
      if (!inventory) return "unavailable";
      const account = inventory.find((a) => a.id === ids[app] && a.toolkit.slug === app);
      if (account?.status === "ACTIVE" && !account.is_disabled) return "connected";
      return account && pending.includes(account.status) ? "pending" : "expired";
    };
    if (change?.action === "connect") {
      const app = change.app;
      if (!key || ids[app] || (threadId && blocked[app]?.includes(threadId)))
        return yield* failure("Set a project key and disconnect any previous account first.");
      const session = yield* request(key, "tool_router/session", {
        user_id: yield* identity(),
        toolkits: { enable: [app] },
        manage_connections: { enable: true, enable_connection_removal: false },
      });
      const { session_id } = yield* decodeSession(session).pipe(Effect.mapError(offline));
      const result = yield* request(
        key,
        "tool_router/session/" + encodeURIComponent(session_id) + "/link",
        { toolkit: app },
      );
      const link = yield* decodeLink(result).pipe(Effect.mapError(offline));
      if (!URL.canParse(link.redirect_url)) return yield* offline();
      const url = new URL(link.redirect_url);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        !(url.hostname === "composio.dev" || url.hostname.endsWith(".composio.dev")) ||
        !/^[-\w]+$/.test(link.connected_account_id)
      )
        return yield* offline();
      ids[app] = link.connected_account_id;
      authorizationUrl = url.href;
    }
    if (change && change.action !== "access" && change.action !== "disconnect")
      yield* save({ key, accounts: ids, blocked });
    return {
      configured: !!key,
      ...(authorizationUrl ? { authorizationUrl } : {}),
      apps: BotApp.literals.map((app) => ({
        app,
        status: change?.action === "connect" && app === change.app ? "pending" : state(app),
        enabled: !threadId || !blocked[app]?.includes(threadId),
      })),
    };
  });
  const manage = Effect.fn("ConnectedApps.manage")(function* (input: BotAppCommand) {
    return yield* lock.withPermits(1)(update(input));
  });
  const read = Effect.fn("ConnectedApps.read")(function* (threadId: ThreadId, input: AppRead) {
    const { app } = input;
    const current = yield* load();
    if (current.blocked[app]?.includes(threadId))
      return yield* failure("This bot's access to this app is disabled.");
    const id = current.accounts[app];
    if (!id) return null;
    const list = yield* accounts(current.key);
    const account = list.find((a) => a.id === id && a.toolkit.slug === app);
    if (account && pending.includes(account.status)) return null;
    if (!account || account.status !== "ACTIVE" || account.is_disabled)
      return yield* failure("Reconnect the app in Settings → Tools.");
    const { slug, args } = operation(input);
    const user_id = yield* identity();
    const check = Effect.fn("ConnectedApps.check")(function* () {
      const latest = yield* load();
      if (latest.accounts[app] !== id || latest.blocked[app]?.includes(threadId))
        return yield* failure("App access changed. Try again.");
    });
    yield* check();
    const raw = yield* request(current.key, "tools/execute/" + slug, {
      user_id,
      connected_account_id: id,
      arguments: args,
    });
    const result = yield* decodeResult(raw).pipe(Effect.mapError(offline));
    if (!result.successful)
      return yield* failure(
        "Composio could not complete the search. Check your query and account permissions.",
      );
    yield* check();
    const text = yield* encodeResultData(result.data ?? {}).pipe(Effect.mapError(offline));
    return text.length > 24000 ? text.slice(0, 24000) + "… [truncated]" : text;
  });
  return ConnectedApps.of({ manage, read });
});
export const layer = Layer.effect(ConnectedApps, make);
