import {
  OrchestratorMcpFailure,
  type OrchestrationV2ThreadShell,
  type ThreadId,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import { readCaller, unavailable } from "./threadAccess.ts";

export const deniedBotChange = (
  message = "Only the active Chief of Staff can manage other bots. Change the Chief in the bot editor.",
) => new OrchestratorMcpFailure({ code: "capability_denied", message });

export const needsUserAttention = (shell: OrchestrationV2ThreadShell) =>
  !!(
    shell.status === "failed" ||
    shell.pendingRuntimeRequest ||
    shell.hasActionableProposedPlan ||
    shell.pendingGuestMessageCount ||
    shell.runningSubagentCount ||
    shell.pendingBackgroundTasks?.length
  );

export const chiefContext = Effect.fn("BotTeam.chiefContext")(function* () {
  const context = yield* readCaller();
  const { caller, scope, threads } = context;
  if (
    !caller?.botScope?.chiefOfStaff ||
    !caller.botAvatar ||
    caller.archivedAt ||
    caller.deletedAt ||
    !caller.activeRunId ||
    caller.linkOrigin ||
    caller.delegatedFrom ||
    caller.workflowRun ||
    scope.thread?.subagent ||
    scope.client?.linked
  )
    return yield* deniedBotChange();
  const { thread, messages } = yield* threads
    .getThreadRecords(caller.id, ["messages"], {
      messageRoles: ["user"],
      messageRunIds: [caller.activeRunId],
    })
    .pipe(Effect.mapError(unavailable));
  const message = messages[0];
  if (
    !thread.bot?.scope?.chiefOfStaff ||
    thread.guestShare ||
    thread.archivedAt ||
    thread.deletedAt ||
    !message ||
    message.senderThreadId ||
    message.linkedSender ||
    message.context?.guest
  )
    return yield* deniedBotChange();
  const direct = message.createdBy === "user" && !message.scheduledTaskId && !message.notification;
  return { ...context, caller, message, direct };
});

export const requireChief = Effect.fn("BotTeam.requireChief")(function* (target?: ThreadId) {
  const ctx = yield* chiefContext();
  if (!ctx.direct || ctx.caller.id === target) return yield* deniedBotChange();
  return ctx.caller.id;
});
