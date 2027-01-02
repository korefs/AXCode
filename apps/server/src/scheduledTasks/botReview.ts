import type { OrchestrationV2AppThread, ScheduledTaskSchedule, ThreadId } from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import { nextScheduledRunAt } from "./Schedule.ts";

const botBriefId = (id: ThreadId) => `axcode:brief:${id}`;
export const botReviewId = (id: ThreadId) => `axcode:review:${id}`;

const encode = Schema.encodeSync(Schema.fromJsonString(Schema.Unknown));

const reviewPrompt =
  "Review my recent conversations with you. Consolidate durable preferences, decisions, corrections and open commitments. Reconcile changes with your previous memory. Reply in my language with a concise updated memory only. Omit credentials, sensitive data and temporary details. Do not use tools or execute tasks during this review.";

// Called inside the command receipt transaction, so retries never recreate an edited or removed review.
export const insertBotReview = Effect.fn("BotReview.insert")(function* (
  thread: OrchestrationV2AppThread,
) {
  if (!thread.bot) return;
  const sql = yield* SqlClient.SqlClient;
  yield* insertDaily(
    sql,
    thread,
    botReviewId(thread.id),
    "Memory review",
    reviewPrompt,
    thread.bot.initialReviewTime,
  );
});

function briefTime(thread: OrchestrationV2AppThread | null) {
  return thread?.bot?.scope?.chiefOfStaff &&
    !thread.bot.scope.chiefHome?.pendingDestination &&
    !thread.archivedAt &&
    !thread.deletedAt
    ? thread.bot.scope.briefTime
    : undefined;
}
export const syncBotBrief = Effect.fn("BotReview.syncBrief")(function* (
  sql: SqlClient.SqlClient,
  thread: OrchestrationV2AppThread,
  previous: OrchestrationV2AppThread | null,
) {
  const time = briefTime(thread);
  if (time === briefTime(previous)) return;
  const id = botBriefId(thread.id);
  yield* sql`DELETE FROM scheduled_tasks WHERE task_id=${id}`;
  if (time)
    yield* insertDaily(
      sql,
      thread,
      id,
      "Daily brief",
      "Prepare today's short team brief in my language. Use axcode_team inbox and status. Summarize completed work, unresolved failures, reviews, pending decisions and open pull requests with their sources. Do not change anything, acknowledge items or start tasks.",
      time,
    );
});

const insertDaily = Effect.fn("BotReview.insertDaily")(function* (
  sql: SqlClient.SqlClient,
  thread: OrchestrationV2AppThread,
  id: string,
  label: string,
  prompt: string,
  timeOfDay: string,
) {
  const now = yield* DateTime.withCurrentZoneLocal(DateTime.nowInCurrentZone);
  const schedule: ScheduledTaskSchedule = {
    type: "fixed_time",
    timeOfDay,
  };
  const next = nextScheduledRunAt(schedule, now);
  const created = DateTime.formatIso(thread.createdAt);
  yield* sql`INSERT INTO scheduled_tasks ${sql.insert({
    task_id: id,
    title: `${thread.title} · ${label}`,
    prompt,
    enabled:
      thread.bot?.scope?.chiefOfStaff &&
      thread.createdBy === "system" &&
      id === botReviewId(thread.id)
        ? 0
        : 1,
    schedule_json: encode(schedule),
    project_id: thread.projectId,
    thread_id: thread.id,
    thread_mode: "continue",
    send_mode: "queue",
    workspace_strategy_json: encode({ type: "root" }),
    model_selection_json: encode(thread.modelSelection),
    runtime_mode: thread.runtimeMode,
    interaction_mode: "default",
    created_by: thread.createdBy,
    creation_source: thread.creationSource,
    created_at: created,
    updated_at: created,
    next_run_at: next ? DateTime.formatIso(DateTime.toUtc(next)) : null,
    last_run_status: "never",
    run_count: 0,
  })}`;
});
