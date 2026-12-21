import { assert, it } from "@effect/vitest";
import {
  CommandId,
  MessageId,
  PlanId,
  ProjectId,
  ProviderDriverKind,
  ProviderInstanceId,
  ThreadId,
  TurnItemId,
} from "@t3tools/contracts";
import { ProviderAdapterOpenSessionError } from "@t3tools/provider-core/server/ProviderAdapter";
import { checkpointWorkspace } from "@t3tools/provider-testing/replayWorkspace";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import {
  makeMcpTestBaseLayer,
  makeScriptedProviderAdapter,
  type ScriptedStartedTurn,
} from "../../testkit/McpToolkitSupport.ts";
import { ClaudeProviderCapabilities } from "./Adapters/ClaudeAdapter.ts";
import { OrchestrationEffectWorkerV2 } from "./EffectWorker.ts";
import { EventSinkV2 } from "./EventSink.ts";
import { OrchestratorV2 } from "./Orchestrator.ts";
import { layerFromAdapters } from "./ProviderAdapterRegistry.ts";

it.effect.each([
  "complete",
  "interrupt",
  "exhaust",
  "empty",
  "denied",
  "startup",
  "direct",
  "direct-work",
  "plan-only",
  "supervise",
  "limit",
  "repair",
  "blocked",
  "steer",
  "steer-review",
  "restart",
  "native",
  "milestone",
  "review-fallback",
] as const)("a single orchestrated run can %s across provider instances", (scenario) =>
  Effect.gen(function* () {
    const driver = ProviderDriverKind.make("claudeAgent");
    const cwd = yield* checkpointWorkspace("agent-orchestration");
    const turns: Array<ScriptedStartedTurn> = [];
    const steers = yield* Queue.unbounded<string>();
    const liveSteering =
      scenario === "steer" || scenario === "milestone" || scenario === "steer-review";
    const planner = { instanceId: ProviderInstanceId.make("claudeAgent"), model: "plan" };
    const executor = { instanceId: ProviderInstanceId.make("proxy"), model: "build" };
    const backup = { ...planner, model: "backup", options: [{ id: "effort", value: "high" }] };
    const layer = makeMcpTestBaseLayer({
      name: "agent-orchestration",
      settings: { providerInstances: { [executor.instanceId]: { driver, enabled: true } } },
      adapterRegistry: layerFromAdapters(
        [planner, executor].map((pick) => {
          const adapter = makeScriptedProviderAdapter({
            ...pick,
            driver,
            cwd,
            capabilities: {
              ...ClaudeProviderCapabilities,
              turns: {
                ...ClaudeProviderCapabilities.turns,
                supportsActiveSteering: liveSteering,
                supportsSteeringByInterruptRestart: true,
                activeSteeringInterruptsTools: false,
              },
            },
            turns,
          });
          if (liveSteering) {
            return {
              ...adapter,
              openSession: (input) =>
                adapter.openSession(input).pipe(
                  Effect.map(
                    (session) =>
                      ({
                        ...session,
                        steerTurn: ({ message }) =>
                          Queue.offer(steers, message.text).pipe(Effect.asVoid),
                      }) satisfies typeof session,
                  ),
                ),
            } satisfies typeof adapter;
          }
          if (scenario !== "startup" || pick !== executor) return adapter;
          return {
            ...adapter,
            openSession: ({ providerSessionId }) =>
              Effect.fail(new ProviderAdapterOpenSessionError({ driver, providerSessionId })),
          } satisfies typeof adapter;
        }),
      ),
    });
    yield* Effect.gen(function* () {
      const orchestrator = yield* OrchestratorV2;
      const worker = yield* OrchestrationEffectWorkerV2;
      const sink = yield* EventSinkV2;
      const threadId = ThreadId.make("thread:orchestration");
      const modelSelection = {
        ...executor,
        orchestration: {
          orchestrator: [planner, backup],
          executor: [executor, backup],
        },
      };
      const source = { threadId, createdBy: "user", creationSource: "web" } as const;
      yield* orchestrator.dispatch({
        ...source,
        type: "thread.create",
        commandId: CommandId.make("create"),
        projectId: ProjectId.make("project:orchestration"),
        title: "Build",
        modelSelection,
        runtimeMode:
          scenario === "review-fallback"
            ? "auto"
            : scenario === "native"
              ? "auto-accept-edits"
              : "full-access",
        interactionMode: scenario === "plan-only" ? "plan" : "default",
        branch: null,
        worktreePath: cwd,
      });
      yield* orchestrator.dispatch({
        ...source,
        type: "message.dispatch",
        commandId: CommandId.make("ask"),
        messageId: MessageId.make("message:ask"),
        text: "Implement the change",
        attachments: [],
        dispatchMode: { type: "start_immediately" },
      });
      const settle = Effect.fn("test.settle")(function* (
        model: string,
        status: "failed" | "completed" | "interrupted",
        action = "EXECUTE",
        body = "Inspect the parser and run its tests.",
      ) {
        const from = yield* sink.latestSequence();
        yield* worker.drain();
        yield* orchestrator.streamDomainEventsFrom(from).pipe(
          Stream.filter(
            (event) =>
              (event.type === "provider-turn.updated" && event.payload.status === "running") ||
              (event.type === "run.updated" && event.payload.status === "failed"),
          ),
          Stream.take(1),
          Stream.runDrain,
        );
        const projection = yield* orchestrator.getThreadProjection(threadId);
        const current = turns.at(-1)!;
        assert.equal(current.turn.modelSelection.model, model);
        const { turn, events } = current;
        const { runtimeMode, interactionMode } = projection.thread;
        assert.equal(turn.runtimePolicy.runtimeMode, runtimeMode);
        assert.equal(turn.runtimePolicy.interactionMode, interactionMode);
        assert.deepEqual(projection.attempts.find((a) => a.id === turn.attemptId)?.startedModes, {
          runtimeMode,
          interactionMode,
        });
        const providerTurn = projection.providerTurns.find(
          (p) => p.runAttemptId === turn.attemptId,
        )!;
        const now = yield* DateTime.now;
        const terminal = {
          type: "turn.terminal",
          driver,
          providerThreadId: providerTurn.providerThreadId,
          providerTurnId: providerTurn.id,
          runOrdinal: turn.runOrdinal,
          threadDisposition: "reusable",
        } as const;
        const after = yield* sink.latestSequence();
        if (
          ((scenario === "steer" || scenario === "restart") && model === "build") ||
          (scenario === "steer-review" && turns.length === 3)
        ) {
          yield* orchestrator.dispatch({
            ...source,
            type: "message.dispatch",
            commandId: CommandId.make("user-guidance"),
            messageId: MessageId.make("message:steer"),
            text: "Keep the public API unchanged.",
            attachments: [],
            modelSelection,
            dispatchMode: {
              type: scenario === "restart" ? "restart_active" : "steer_active",
              targetRunId: turn.runId,
            },
          });
          if (scenario === "restart") {
            yield* Queue.offer(events, {
              type: "provider_turn.updated",
              driver,
              providerTurn: { ...providerTurn, status: "interrupted", completedAt: now },
            });
            yield* Queue.offer(events, { ...terminal, status: "interrupted", failure: null });
            return;
          }
          yield* worker.drain();
          assert.include(
            yield* Queue.take(steers),
            scenario === "steer-review" ? "Keep the public API unchanged." : "BLOCKED",
          );
        }
        if (
          ((scenario === "blocked" || scenario === "milestone") && model === "build") ||
          scenario === "direct-work"
        ) {
          const count = scenario === "blocked" ? 2 : scenario === "milestone" ? 20 : 1;
          for (let ordinal = 1; ordinal <= count; ordinal++) {
            yield* Queue.offer(events, {
              type: "turn_item.updated",
              driver,
              turnItem: {
                id: TurnItemId.make(`check:${turn.attemptId}:${ordinal}`),
                threadId,
                runId: turn.runId,
                nodeId: turn.rootNodeId,
                providerThreadId: providerTurn.providerThreadId,
                providerTurnId: providerTurn.id,
                nativeItemRef: null,
                parentItemId: null,
                ordinal,
                status: scenario === "blocked" ? "failed" : "completed",
                title: null,
                startedAt: now,
                completedAt: now,
                updatedAt: now,
                type: "command_execution",
                input: "pnpm test parser",
                exitCode: scenario === "blocked" ? 1 : 0,
              },
            });
          }
          if (scenario === "milestone") assert.include(yield* Queue.take(steers), "PROGRESS");
        }
        if (status === "completed" && (scenario !== "empty" || turns.length === 1)) {
          yield* Queue.offer(events, {
            type: "turn_item.updated",
            driver,
            turnItem: {
              id: TurnItemId.make(`reply:${turn.attemptId}`),
              threadId,
              runId: turn.runId,
              nodeId: turn.rootNodeId,
              providerThreadId: providerTurn.providerThreadId,
              providerTurnId: providerTurn.id,
              nativeItemRef: null,
              parentItemId: null,
              ordinal: 100 + turns.length,
              status: "completed",
              title: null,
              startedAt: now,
              completedAt: now,
              updatedAt: now,
              ...((scenario === "native" || scenario === "plan-only") && turns.length === 1
                ? {
                    type: "proposed_plan" as const,
                    planId: PlanId.make("native-plan"),
                    markdown: body,
                  }
                : {
                    type: "assistant_message" as const,
                    ...(scenario === "empty" ? { phase: "commentary" as const } : {}),
                    messageId: MessageId.make(`message:${turn.attemptId}`),
                    text: action ? `${body}\n<!-- AXCODE:${action} -->` : body,
                  }),
              streaming: false,
            },
          });
        }
        yield* Queue.offer(events, {
          type: "provider_turn.updated",
          driver,
          providerTurn: { ...providerTurn, status, completedAt: now },
        });
        yield* Queue.offer(
          events,
          status === "failed"
            ? {
                ...terminal,
                status,
                failureItemOrdinal: 1,
                failure: {
                  class: scenario === "denied" ? "permission_error" : "usage_limit",
                  message: "Limit reached",
                  code: null,
                  retryable: null,
                },
              }
            : { ...terminal, status, failure: null },
        );
        yield* orchestrator.streamDomainEventsFrom(after).pipe(
          Stream.filter(
            (event) => event.type === "run.updated" && event.payload.status !== "running",
          ),
          Stream.take(1),
          Stream.runDrain,
        );
      });
      if (
        [
          "direct",
          "direct-work",
          "plan-only",
          "supervise",
          "limit",
          "repair",
          "blocked",
          "steer",
          "steer-review",
          "restart",
          "native",
          "milestone",
          "review-fallback",
        ].includes(scenario)
      ) {
        if (scenario === "direct") {
          yield* settle("plan", "completed", "RESPOND", "Here is your answer.");
        } else if (scenario === "direct-work") {
          yield* settle("plan", "completed", "COMPLETE", "The parser tests passed.");
          assert.notInclude(turns[0]!.turn.message.text, "Read and inspect only");
        } else if (scenario === "plan-only") {
          yield* settle("plan", "completed");
        } else {
          yield* settle("plan", "completed");
          yield* settle("build", "completed", "PROGRESS", "Parser updated.");
          if (scenario === "limit") {
            for (let round = 1; round <= 5; round++) {
              yield* settle("plan", "completed", "CONTINUE", "Review the remaining files.");
              if (round < 5) yield* settle("build", "completed", "PROGRESS");
            }
          } else if (scenario === "steer-review") {
            yield* settle("plan", "completed", "COMPLETE", "Stale result");
            yield* settle("plan", "completed", "RESPOND", "What interface should be preserved?");
            assert.include(turns[3]!.turn.message.text, "Keep the public API unchanged.");
          } else if (scenario === "blocked" || scenario === "steer" || scenario === "restart") {
            yield* settle("plan", "completed", "RESPOND", "Which behavior do you want?");
            assert.include(turns[2]!.turn.message.text, "Resolve the blockage");
            assert.include(
              turns[2]!.turn.message.text,
              scenario !== "blocked" ? "Keep the public API unchanged." : "pnpm test parser",
            );
          } else {
            if (scenario === "supervise") {
              yield* settle("plan", "completed", "CONTINUE", "Check the missing branch.");
              yield* settle("build", "completed", "BLOCKED", "Missing fixture.");
              yield* settle("plan", "completed", "EXECUTE", "Use a generated fixture.");
              yield* settle("build", "completed", "DONE", "Generated fixture.");
              yield* settle("plan", "completed", "REPLAN", "Also cover whitespace.");
              yield* settle("plan", "completed", "EXECUTE", "Add whitespace coverage.");
              yield* settle("build", "completed", "DONE", "All tests passed.");
              assert.include(turns[3]!.turn.message.text, "Check the missing branch.");
              assert.include(turns[4]!.turn.message.text, "Missing fixture.");
              assert.include(turns[5]!.turn.message.text, "Use a generated fixture.");
              assert.include(turns[8]!.turn.message.text, "Add whitespace coverage.");
              assert.equal(turns[8]!.turn.providerThread.id, turns[1]!.turn.providerThread.id);
            }
            if (scenario === "repair") yield* settle("plan", "completed", "", "Looks fine.");
            if (scenario === "review-fallback") yield* settle("plan", "failed");
            yield* settle(
              scenario === "review-fallback" ? "backup" : "plan",
              "completed",
              "COMPLETE",
              "Verified.",
            );
            assert.include(turns[2]!.turn.message.text, "Parser updated.");
            if (scenario === "native")
              assert.include(turns[1]!.turn.message.text, "Inspect the parser");
            assert.include(turns.at(-1)!.turn.message.text, "Independently review");
          }
        }
        yield* worker.drain();
        const final = yield* orchestrator.getThreadProjection(threadId);
        assert.lengthOf(final.runs, 1);
        assert.equal(final.runs[0]?.status, scenario === "limit" ? "failed" : "completed");
        assert.isFalse(
          final.turnItems.some(
            (item) => item.type === "assistant_message" && item.text.includes("AXCODE:"),
          ),
        );
        if (scenario === "direct" || scenario === "direct-work" || scenario === "plan-only")
          assert.lengthOf(turns, 1);
        if (scenario === "limit") {
          assert.lengthOf(turns, 11);
          assert.isTrue(
            final.turnItems.some(
              (item) =>
                item.type === "error" && item.failure.message.includes("5 execution rounds"),
            ),
          );
        }
        if (scenario === "supervise")
          assert.equal(final.thread.activeProviderThreadId, turns[1]!.turn.providerThread.id);
        return;
      }
      yield* settle(
        "plan",
        scenario === "interrupt"
          ? "interrupted"
          : scenario === "empty" || scenario === "startup"
            ? "completed"
            : "failed",
      );
      const stopped = scenario === "interrupt" || scenario === "denied";
      if (!stopped) {
        yield* settle("backup", scenario === "exhaust" ? "failed" : "completed");
      }
      if (scenario === "complete") {
        yield* settle("build", "failed");
        yield* settle("backup", "completed");
        assert.deepEqual(
          turns.map(({ turn }) => turn.modelSelection.instanceId),
          [planner.instanceId, planner.instanceId, executor.instanceId, planner.instanceId],
        );
        assert.deepEqual(turns[1]!.turn.modelSelection.options, backup.options);
        for (const { turn } of turns.slice(2)) {
          assert.include(turn.message.text, "Inspect the parser and run its tests.");
          assert.include(turn.message.text, "Implement the change");
        }
        yield* settle("backup", "completed", "COMPLETE", "Verified.");
      }
      if (scenario === "startup") yield* settle("plan", "completed", "COMPLETE", "Verified.");
      yield* worker.drain();
      const result = yield* orchestrator.getThreadProjection(threadId);
      assert.lengthOf(result.runs, 1);
      assert.lengthOf(
        result.messages.filter((message) => message.role === "user"),
        1,
      );
      assert.equal(
        result.runs[0]?.status,
        scenario === "complete" || scenario === "startup"
          ? "completed"
          : scenario === "interrupt"
            ? "interrupted"
            : "failed",
      );
      assert.lengthOf(
        turns,
        scenario === "complete" ? 5 : scenario === "startup" ? 3 : stopped ? 1 : 2,
      );
      if (scenario === "startup") {
        assert.equal(result.runs[0]?.agentStage?.peerIndex, 1);
        assert.include(turns[1]!.turn.message.text, "Orchestrator's plan:\nInspect the parser");
      }
      if (scenario === "complete") {
        assert.deepEqual(
          result.turnItems.flatMap((item) =>
            item.type === "system_notice" && item.agentStage ? [item.agentStage] : [],
          ),
          [
            { label: "Orchestrator", ...planner },
            {
              label: "Orchestrator · fallback 1",
              instanceId: backup.instanceId,
              model: backup.model,
            },
            { label: "Executor", ...executor },
            {
              label: "Executor · fallback 1",
              instanceId: backup.instanceId,
              model: backup.model,
            },
            {
              label: "Orchestrator · Review 1 · fallback 1",
              instanceId: backup.instanceId,
              model: backup.model,
            },
          ],
        );
        yield* orchestrator.dispatch({
          type: "thread.runtime-mode.set",
          commandId: CommandId.make("lower-permissions"),
          threadId,
          runtimeMode: "approval-required",
        });
        yield* orchestrator.dispatch({
          ...source,
          type: "message.dispatch",
          commandId: CommandId.make("follow-up"),
          messageId: MessageId.make("message:follow-up"),
          text: "Verify the previous change",
          attachments: [],
          dispatchMode: { type: "start_immediately" },
        });
        yield* settle("plan", "completed");
        yield* settle("build", "completed");
        yield* settle("plan", "completed", "COMPLETE");
        assert.include(turns[5]!.turn.message.text, "Implement the change");
        assert.deepEqual(
          turns.slice(5).map(({ turn }) => turn.modelSelection.instanceId),
          [planner.instanceId, executor.instanceId, planner.instanceId],
        );
        const followUp = yield* orchestrator.getThreadProjection(threadId);
        const activeThread = followUp.providerThreads.find(
          (thread) => thread.id === followUp.thread.activeProviderThreadId,
        );
        assert.equal(activeThread?.providerInstanceId, executor.instanceId);
      }
    }).pipe(Effect.provide(layer));
  }),
);
