import {
  type EnvironmentId,
  type ThreadId,
  type OrchestratorMcpEnvironmentLink,
  type OrchestratorMcpThreadListItem,
  OrchestratorMcpFailure,
  canonicalJsonDigest,
} from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import * as Effect from "effect/Effect";
import { PeerForwarding } from "../peer/PeerForwarding.ts";
import { RemoteDelegation } from "../peer/RemoteDelegation.ts";
import { type McpInvocationScope, threadLinkFor } from "./McpInvocationContext.ts";
import { OrchestratorToolkit } from "./toolkits/orchestrator/tools.ts";

const isFailure = Schema.is(OrchestratorMcpFailure);
const tools = OrchestratorToolkit.tools;
type Machine = { environmentId: EnvironmentId; machine: string };
type Member = { machine: Machine; thread: OrchestratorMcpThreadListItem };
type Problem = Partial<Machine> & { reason: string };

const list = Effect.fn("LinkedBotTeam.list")(function* (
  scope: McpInvocationScope,
  environmentId: EnvironmentId,
  inbox: boolean,
) {
  const peers = yield* PeerForwarding;
  const threads: OrchestratorMcpThreadListItem[] = [];
  let cursor = 0;
  for (let page = 0; page < 5; page++) {
    const result = yield* peers.call(scope, tools.axcode_thread_list, environmentId, {
      allProjects: true,
      includeSubagents: false,
      limit: 100,
      cursor,
      ...(inbox ? { attentionOnly: true } : { botsOnly: true }),
    });
    // Older servers can ignore the inbox filter and return ordinary thread rows.
    if (inbox && result.threads.some((thread) => !thread.attention))
      return { threads, partial: true };
    for (const t of result.threads) {
      if (
        t.botRole === "chief" ||
        t.archivedAt ||
        t.delegatedFrom ||
        t.relationshipToParent === "subagent"
      )
        continue;
      if (inbox ? !!t.attention : t.botRole === "bot") threads.push(t);
    }
    if (result.nextCursor === null) return { threads, partial: false };
    if (result.nextCursor <= cursor) break;
    cursor = result.nextCursor;
  }
  return { threads, partial: true };
});

export const linkedTeam = Effect.fn("LinkedBotTeam.read")(function* (
  scope: McpInvocationScope,
  inbox: boolean,
  machineId?: EnvironmentId,
) {
  const members: Member[] = [];
  const unavailable: Problem[] = [];
  const machines: Array<Machine & { access: OrchestratorMcpEnvironmentLink["access"] }> = [];
  const result = { members, unavailable, machines };
  if (machineId === scope.environmentId) return result;
  if (scope.linkedEnvironments === false) {
    unavailable.push({ reason: "linked environments disabled" });
    return result;
  }
  const peers = yield* PeerForwarding;
  const linked = yield* peers.links(scope).pipe(Effect.timeout("8 seconds"), Effect.result);
  if (linked._tag === "Failure") {
    unavailable.push({ reason: "could not list linked environments" });
    return result;
  }
  const links = linked.success.links.filter(
    (l) => l.environmentId !== scope.environmentId && (!machineId || l.environmentId === machineId),
  );
  if (machineId && !links.length)
    unavailable.push({ environmentId: machineId, reason: "not linked" });
  const pages = yield* Effect.forEach(
    links,
    (link) =>
      Effect.gen(function* () {
        if (link.status !== "reachable") return { link, reason: link.status };
        const page = yield* list(scope, link.environmentId, inbox).pipe(
          Effect.timeout("10 seconds"),
          Effect.result,
        );
        if (page._tag === "Failure")
          return {
            link,
            reason: isFailure(page.failure) ? page.failure.code : "timeout",
          };
        return { link, page: page.success };
      }),
    { concurrency: 4 },
  );
  for (const { link, page, reason } of pages) {
    const machine = { environmentId: link.environmentId, machine: link.label };
    if (!page) {
      unavailable.push({ ...machine, reason });
      continue;
    }
    if (page.partial) unavailable.push({ ...machine, reason: "partial list" });
    machines.push({ ...machine, access: link.access });
    for (const thread of page.threads) members.push({ machine, thread });
  }
  return result;
});

export const assignLinkedBots = Effect.fn("LinkedBotTeam.assign")(function* (
  scope: McpInvocationScope,
  machineId: EnvironmentId,
  ids: readonly ThreadId[],
  message: string,
  batch: string,
) {
  const team = yield* linkedTeam(scope, false, machineId);
  const machine = team.machines[0];
  if (!machine || machine.access !== "full-access") {
    return yield* new OrchestratorMcpFailure({
      code: "capability_denied",
      message: machine
        ? "Existing remote bots require a full-access link."
        : "Remote team unavailable: " + team.unavailable[0]?.reason,
    });
  }
  const targets = yield* Effect.forEach(ids, (id) => {
    const member = team.members.find((m) => m.thread.threadId === id);
    return member
      ? Effect.succeed(member.thread)
      : Effect.fail(
          new OrchestratorMcpFailure({
            code: "invalid_request",
            message: "Choose a bot listed on this machine.",
          }),
        );
  });
  const peers = yield* PeerForwarding;
  const remote = yield* RemoteDelegation;
  const receipts = yield* Effect.forEach(targets, (t) =>
    Effect.gen(function* () {
      const id = t.threadId;
      const request = {
        threadId: id,
        message,
        mode: "queue" as const,
        requireTeamBot: true,
        clientRequestId: "team-" + canonicalJsonDigest([batch, machineId, id]),
      };
      const sent = yield* Effect.result(
        peers.call(scope, tools.axcode_thread_send, machineId, request),
      );
      if (sent._tag === "Failure") return { id, status: "unconfirmed", reason: sent.failure.code };
      const tracked = yield* Effect.result(
        remote.followUp(scope, machineId, request, sent.success, {
          botAvatar: t.botAvatar,
          label: machine.machine,
          title: t.title,
          providerInstanceId: t.providerInstanceId,
          model: t.model,
        }),
      );
      const taskId = tracked._tag === "Success" ? tracked.success.taskId : undefined;
      return {
        id,
        runId: sent.success.runId,
        taskId,
        status: sent.success.status,
        tracked: !!taskId,
        link: threadLinkFor({ ...scope, environmentId: machineId }, id, t.title),
      };
    }),
  );
  return {
    batch,
    ...machine,
    receipts,
    next: "End the turn for tracked tasks. Results return automatically. For unconfirmed or untracked sends check the remote thread before any retry.",
  };
});
