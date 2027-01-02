import {
  isMovedThreadId,
  linkOriginIsFenced,
  type OrchestrationV2ThreadShell,
  ModelSelection,
  ProjectBot,
  ThreadId,
  type OrchestrationV2AppThread,
  type RunId,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import type * as SqlClient from "effect/sql/SqlClient";

export function outsideBotTeam(
  t: Pick<OrchestrationV2ThreadShell, "id" | "linkOrigin" | "handoff"> & {
    readonly botAvatar?: OrchestrationV2ThreadShell["botAvatar"];
    readonly bot?: OrchestrationV2AppThread["bot"];
  },
) {
  if (t.handoff?.state === "departed") return true;
  return (
    !!t.linkOrigin &&
    (!(t.bot || t.botAvatar) || !isMovedThreadId(t.id) || linkOriginIsFenced(t.linkOrigin))
  );
}

export const provisioningChief = Context.Reference<boolean>("axcode/provisioningChief", {
  defaultValue: () => false,
});
export const teamActor = Context.Reference<ThreadId | undefined>("axcode/teamActor", {
  defaultValue: () => undefined,
});
export const snapshot = Schema.fromJsonString(
  Schema.Struct({
    title: Schema.String,
    bot: ProjectBot,
    model: ModelSelection,
    skills: Schema.Record(Schema.String, Schema.Boolean),
    archived: Schema.Boolean,
  }),
);
export const teamSnapshot = (t: OrchestrationV2AppThread) =>
  t.bot
    ? Schema.encodeSync(snapshot)({
        title: t.title,
        bot: t.bot,
        model: t.modelSelection,
        skills: t.toolOverrides?.skills ?? {},
        archived: !!t.archivedAt,
      })
    : "";
export interface Job {
  readonly id: string;
  readonly batch: string;
  readonly owner: ThreadId;
  readonly worker: ThreadId;
  readonly topic: string;
  readonly criteria: string;
  readonly kind: string;
  readonly created: number;
  readonly run_id: RunId | null;
  readonly outcome: string | null;
  readonly delivered: number;
}
interface Change {
  readonly id: number;
  readonly actor: ThreadId;
  readonly target: ThreadId;
  readonly kind: string;
  readonly previous: string;
  readonly current: string;
  readonly created: number;
  readonly undone: number;
}
export function makeBotTeamStore(sql: SqlClient.SqlClient) {
  const record = Effect.fn("BotTeam.record")(function* (
    actor: ThreadId,
    target: string,
    kind: string,
    previous: string,
    current: string,
  ) {
    if (current === previous) return;
    yield* sql`INSERT INTO axcode_bot_changes (actor,target,kind,previous,current,created)
      VALUES (${actor},${target},${kind},${previous},${current},${yield* Clock.currentTimeMillis})`;
    yield* sql`DELETE FROM axcode_bot_changes WHERE id <= last_insert_rowid()-300`;
  });
  const notes = (audiences: readonly string[]) => sql<{
    audience: string;
    name: string;
    note: string;
  }>`
    SELECT audience,name,note FROM axcode_bot_notes WHERE ${sql.in("audience", audiences)}
    ORDER BY updated DESC LIMIT 40`;
  const writeNote = Effect.fn("BotTeam.writeNote")(function* (
    actor: ThreadId,
    audience: string,
    name: string,
    note: string,
    expected?: string,
  ) {
    const [old] = yield* sql<{
      note: string;
    }>`SELECT note FROM axcode_bot_notes WHERE audience=${audience} AND name=${name}`;
    if (expected !== undefined && (old?.note ?? "") !== expected) return false;
    if (note)
      yield* sql`INSERT INTO axcode_bot_notes (audience,name,note,updated)
       VALUES (${audience},${name},${note},${yield* Clock.currentTimeMillis})
       ON CONFLICT(audience,name) DO UPDATE SET note=excluded.note,updated=excluded.updated`;
    else yield* sql`DELETE FROM axcode_bot_notes WHERE audience=${audience} AND name=${name}`;
    yield* record(actor, audience, "note:" + name, old?.note ?? "", note);
    return true;
  }, sql.withTransaction);
  const reserve = Effect.fn("BotTeam.reserve")(function* (jobs: readonly Job[]) {
    const head = jobs[0]!;
    const prior =
      yield* sql<Job>`SELECT * FROM axcode_bot_jobs WHERE owner=${head.owner} AND batch=${head.batch}`;
    if (prior.length) return prior;
    for (const job of jobs) yield* sql`INSERT INTO axcode_bot_jobs ${sql.insert({ ...job })}`;
    return [];
  }, sql.withTransaction);
  return {
    record,
    notes,
    writeNote,
    reserve,
    roster: () => sql<{
      id: ThreadId;
      title: string;
    }>`SELECT thread_id AS id,json_extract(payload_json,'$.title') AS title FROM orchestration_v2_projection_threads
       WHERE archived_at IS NULL AND deleted_at IS NULL AND json_valid(payload_json) AND json_extract(payload_json,'$.bot') IS NOT NULL
       AND json_extract(payload_json,'$.handoff.state') IS NOT 'departed'
       AND json_extract(payload_json,'$.guestShare') IS NULL AND json_extract(payload_json,'$.linkOrigin') IS NULL
       ORDER BY thread_id LIMIT 24`,
    bots: () => sql<{ id: ThreadId; chief: number | null; monitor: number | null }>`
      SELECT thread_id AS id,json_extract(payload_json,'$.bot.scope.chiefOfStaff') AS chief,
        CASE WHEN json_extract(payload_json,'$.bot.scope.chiefHome.pendingDestination') IS NULL
             THEN json_extract(payload_json,'$.bot.scope.monitorTeam') END AS monitor FROM orchestration_v2_projection_threads
      WHERE archived_at IS NULL AND deleted_at IS NULL AND json_valid(payload_json) AND json_extract(payload_json,'$.bot') IS NOT NULL
       AND json_extract(payload_json,'$.handoff.state') IS NOT 'departed'`,
    recent: (owner: ThreadId, since: number) =>
      sql<
        Pick<Job, "kind" | "worker" | "batch" | "run_id">
      >`SELECT kind,worker,batch,run_id FROM axcode_bot_jobs WHERE owner=${owner} AND created>=${since}`,
    retries: (worker: ThreadId, since: number) =>
      sql`SELECT 1 FROM axcode_bot_jobs WHERE worker=${worker} AND kind='retry' AND created>=${since} LIMIT 2`,
    exists: (id: string) =>
      sql`SELECT 1 FROM axcode_bot_jobs WHERE id=${id}`.pipe(Effect.map((rows) => rows.length > 0)),
    open: () => sql<Job>`SELECT * FROM axcode_bot_jobs WHERE delivered=0 ORDER BY created`,
    jobs: (
      owner: ThreadId,
      topic?: string,
    ) => sql<Job>`SELECT * FROM axcode_bot_jobs WHERE owner=${owner}
      ${topic ? sql`AND topic=${topic}` : sql``} ORDER BY delivered,created DESC LIMIT 80`,
    assigned: (id: string, run: RunId) =>
      sql`UPDATE axcode_bot_jobs SET run_id=${run} WHERE id=${id} AND outcome IS NULL`,
    finish: (id: string, outcome: string) =>
      sql`UPDATE axcode_bot_jobs SET outcome=${outcome} WHERE id=${id} AND outcome IS NULL`,
    delivered: (batch: string) => sql`UPDATE axcode_bot_jobs SET delivered=1 WHERE batch=${batch}`,
    prune: (since: number) =>
      sql`DELETE FROM axcode_bot_jobs WHERE delivered=1 AND created<${since}`,
    history: (
      actor: ThreadId,
      id?: number,
    ) => sql<Change>`SELECT * FROM axcode_bot_changes WHERE actor=${actor}
      ${id ? sql`AND id=${id}` : sql``} ORDER BY id DESC LIMIT 50`,
    undone: (id: number) => sql`UPDATE axcode_bot_changes SET undone=1 WHERE id=${id}`,
  };
}
