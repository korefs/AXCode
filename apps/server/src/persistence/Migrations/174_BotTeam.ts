import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`CREATE TABLE IF NOT EXISTS axcode_bot_jobs (
    id TEXT PRIMARY KEY, batch TEXT NOT NULL, owner TEXT NOT NULL, worker TEXT NOT NULL,
    kind TEXT NOT NULL, topic TEXT NOT NULL, criteria TEXT NOT NULL, created INTEGER NOT NULL,
    run_id TEXT, outcome TEXT, delivered INTEGER NOT NULL DEFAULT 0
  )`;
  yield* sql`CREATE INDEX IF NOT EXISTS axcode_jobs_open ON axcode_bot_jobs(batch) WHERE delivered=0`;
  yield* sql`CREATE INDEX IF NOT EXISTS axcode_jobs_owner ON axcode_bot_jobs(owner,created DESC)`;
  yield* sql`CREATE TABLE IF NOT EXISTS axcode_bot_notes (
    audience TEXT NOT NULL, name TEXT NOT NULL, note TEXT NOT NULL, updated INTEGER NOT NULL,
    PRIMARY KEY (audience,name)
  )`;
  yield* sql`CREATE TABLE IF NOT EXISTS axcode_bot_changes (
    id INTEGER PRIMARY KEY, actor TEXT NOT NULL, target TEXT NOT NULL, kind TEXT NOT NULL,
    previous TEXT NOT NULL, current TEXT NOT NULL, created INTEGER NOT NULL, undone INTEGER NOT NULL DEFAULT 0
  )`;
  yield* sql`CREATE INDEX IF NOT EXISTS axcode_active_bots ON orchestration_v2_projection_threads(thread_id)
    WHERE archived_at IS NULL AND deleted_at IS NULL AND json_valid(payload_json) AND json_extract(payload_json,'$.bot') IS NOT NULL`;
});
