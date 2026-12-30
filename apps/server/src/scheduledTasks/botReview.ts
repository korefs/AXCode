import type { OrchestrationV2AppThread, ScheduledTaskSchedule, ThreadId } from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import { nextScheduledRunAt } from "./Schedule.ts";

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
  const now = yield* DateTime.withCurrentZoneLocal(DateTime.nowInCurrentZone);
  const schedule: ScheduledTaskSchedule = {
    type: "fixed_time",
    timeOfDay: thread.bot.initialReviewTime,
  };
  const next = nextScheduledRunAt(schedule, now);
  const created = DateTime.formatIso(thread.createdAt);
  yield* sql`INSERT INTO scheduled_tasks ${sql.insert({
    task_id: botReviewId(thread.id),
    title: `${thread.title} · Memory review`,
    prompt: reviewPrompt,
    enabled: 1,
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
