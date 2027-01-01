import { AgentFeedbackKind, AgentFeedbackTrace } from "@t3tools/contracts";
import {
  currentT3McpToolName,
  legacyT3McpToolName,
  resolveT3McpToolId,
} from "@t3tools/shared/t3McpToolPresentation";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

// Code points, as the scrubber caps them, so a valid input stays a valid report after redaction.
const FeedbackText = Schema.String.check(Schema.isMaxCodePoints(300));

/** Turns the outline of a requested report covers at least. */
export const FEEDBACK_TRACE_TURNS = 5;

const reportFields = {
  kind: AgentFeedbackKind,
  subject: Schema.String.annotate({
    description: "AXCode tool name, `axcode` command, or `general`.",
  }),
  expected: FeedbackText,
  actual: FeedbackText,
  workaround: FeedbackText.annotate({ description: "What you did instead, or empty." }),
  // Annotate before the default: an annotation after it never reaches the JSON schema.
  userRequested: Schema.Boolean.annotate({ description: "The user asked for this report." }).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed(false)),
  ),
};

export const FeedbackInput = Schema.Struct({
  ...reportFields,
  turns: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1))
    .annotate({
      description: "How many recent turns, counting this one, the problem spans.",
    })
    .pipe(Schema.withDecodingDefaultKey(Effect.succeed(1))),
});

export const FeedbackTrace = AgentFeedbackTrace;
export type FeedbackTrace = AgentFeedbackTrace;

const storedFields = {
  id: Schema.String,
  threadId: Schema.NullOr(Schema.String),
  createdAt: Schema.String,
  source: Schema.Literals(["mcp", "cli"]),
  sent: Schema.Boolean,
};

export const FeedbackReport = Schema.Struct({
  ...reportFields,
  ...storedFields,
  trace: Schema.NullOr(FeedbackTrace),
});

export const automaticFeedbackNote = (sent: boolean) =>
  sent
    ? "Queued metadata for delivery, including kind and subject. The report text (expected, actual, workaround), threadId, id and createdAt stayed local. No conversation was sent."
    : "Saved locally. Nothing was sent.";

/** The local report and delivery status for automatic feedback. */
export const FeedbackSubmitResult = Schema.Struct({
  ...reportFields,
  ...storedFields,
  note: Schema.optionalKey(Schema.String),
  trace: Schema.NullOr(FeedbackTrace.mapFields(Struct.omit(["entries"]))),
});

export const FEEDBACK_AWAITING_APPROVAL_NOTE =
  "The user sees this report in a card and chooses there whether to send it and whether to include the conversation. Nothing is sent until they do, and you will not learn their choice. Do not wait for it or send it another way. Call again only if the user asks to change it; that shows a new card.";

/** What `axcode_feedback` answers for a requested report: shown to the user, not yet sent. */
export const FeedbackAwaitingApproval = Schema.Struct({
  status: Schema.Literal("awaiting_approval"),
  note: Schema.String,
});
export type FeedbackAwaitingApproval = typeof FeedbackAwaitingApproval.Type;

export const FEEDBACK_OFF_MESSAGE =
  "Agent feedback is off. Turn it on in AXCode under Settings > Maintenance, then try again.";

export class FeedbackOffError extends Schema.TaggedError<FeedbackOffError>()(
  "FeedbackOffError",
  {},
) {
  override get message() {
    return FEEDBACK_OFF_MESSAGE;
  }
}

export type FeedbackSource = "mcp" | "cli";

// Requested reports count when their card is shown, unprompted ones when stored.
export const MAX_REPORTS_PER_TURN = 3;
// Reports from no turn, such as `axcode feedback`, have no turn to count in.
export const MAX_REPORTS_OUTSIDE_TURNS_PER_HOUR = 10;

// One machine sends a problem (a subject and the failed call it follows) once in this long, so a
// day's reports of a problem count machines. Repeats are kept here and not sent.
export const REPEAT_REPORT_WINDOW_HOURS = 24;

export class FeedbackLimitError extends Schema.TaggedError<FeedbackLimitError>()(
  "FeedbackLimitError",
  { scope: Schema.Literals(["turn", "hour", "cards"]) },
) {
  override get message() {
    switch (this.scope) {
      case "turn":
        return `This turn already sent ${MAX_REPORTS_PER_TURN} agent feedback reports; nothing was sent.`;
      case "cards":
        return `This turn already showed the user ${MAX_REPORTS_PER_TURN} agent feedback reports to approve; nothing was shown.`;
      case "hour":
        return `This machine already sent ${MAX_REPORTS_OUTSIDE_TURNS_PER_HOUR} agent feedback reports outside a turn in the last hour; nothing was sent.`;
    }
  }
}

export class FeedbackNotRequestedError extends Schema.TaggedError<FeedbackNotRequestedError>()(
  "FeedbackNotRequestedError",
  { source: Schema.Literals(["mcp", "cli"]) },
) {
  override get message() {
    return this.source === "cli"
      ? "Agent feedback is set to When I ask: ask your agent in a thread to send it, so you can approve what is sent."
      : "Agent feedback is set to When I ask: send a report only when the user asks for one.";
  }
}

export class FeedbackStorageError extends Schema.TaggedError<FeedbackStorageError>()(
  "FeedbackStorageError",
  { cause: Schema.Defect() },
) {
  override get message() {
    return "Could not save agent feedback.";
  }
}

/** The MCP client label `axcode feedback` signs in with, so its reports count as `cli`. */
export const FEEDBACK_CLI_CLIENT_LABEL = "axcode feedback cli";

/** Listed `axcode` command paths a report may name. */
const T3_CLI_COMMANDS: ReadonlyArray<string> = [
  "axcode",
  "axcode help",
  "axcode serve",
  "axcode app",
  "axcode pair",
  "axcode auth",
  "axcode auth connect-device",
  "axcode auth connect-device approve",
  "axcode auth connect-device list",
  "axcode auth connect-device revoke",
  "axcode auth pairing",
  "axcode auth pairing create",
  "axcode auth pairing list",
  "axcode auth pairing revoke",
  "axcode auth session",
  "axcode auth session issue",
  "axcode auth session list",
  "axcode auth session revoke",
  "axcode environment",
  "axcode environment name",
  "axcode environment link",
  "axcode environment list",
  "axcode environment unlink",
  "axcode mcp",
  "axcode mcp url",
  "axcode browser",
  "axcode browser open",
  "axcode browser setup",
  "axcode project",
  "axcode project add",
  "axcode project remove",
  "axcode project rename",
  "axcode thread",
  "axcode thread list",
  "axcode thread start",
  "axcode thread send",
  "axcode thread show",
  "axcode thread configure",
  "axcode usage",
  "axcode usage limits",
  "axcode usage tokens",
  "axcode usage cost",
  "axcode feedback",
  "axcode feedback list",
  "axcode workflow",
  "axcode workflow start",
  "axcode workflow list",
  "axcode workflow show",
  "axcode workflow resume",
  "axcode workflow cancel",
  "axcode workflow signal",
  "axcode workflow withdraw",
  "axcode workflow questions",
  "axcode workflow hooks",
  "axcode workflow store",
  "axcode workflow store list",
  "axcode workflow store set",
  "axcode workflow store delete",
  "axcode up",
  "axcode status",
  "axcode service",
  "axcode service install",
  "axcode service restart",
  "axcode service uninstall",
  "axcode service status",
  "axcode service protect",
  "axcode update",
  "axcode install",
  "axcode uninstall",
  "axcode theme",
  "axcode theme set",
  "axcode theme clear",
  "axcode theme show",
  "axcode trace",
  "axcode trace summary",
  "axcode doctor",
  "axcode policy",
  "axcode policy show",
  "axcode policy check",
  "axcode policy templates",
  "axcode policy settings",
  "axcode triage",
  "axcode connect",
  "axcode connect link",
  "axcode connect login",
  "axcode connect logout",
  "axcode connect publish",
  "axcode connect request",
  "axcode connect request status",
  "axcode connect request cancel",
  "axcode connect status",
  "axcode connect unlink",
];

export type FeedbackInput = typeof FeedbackInput.Type;
export type FeedbackReport = typeof FeedbackReport.Type;

// The shared resolver knows the presented tools; the prefix covers the rest, such as these.
// Codex also registers `axcode-direct` for AXCode tools it keeps out of Code Mode.
const T3_PREFIX = /^(?:mcp[-_]{1,2})?(?:axcode|t3[-_]?code)(?:[-_]direct)?(?:_{1,2}|[.:/])/iu;

/** The bare name of a registered AXCode tool however a provider prefixed it, else undefined. */
export const resolveT3ToolName = (name: string, toolNames: ReadonlyArray<string>) => {
  const tool = [
    resolveT3McpToolId(name),
    currentT3McpToolName(name),
    currentT3McpToolName(name.replace(T3_PREFIX, "")),
  ].find((candidate) => candidate !== null && toolNames.includes(candidate));
  if (tool) return tool;
  // OpenCode 2 prefixes tools with `axcode-<thread>_`, underscores and all: the longest name wins.
  if (!/^(?:axcode|t3-code)-/iu.test(name)) return undefined;
  return toolNames
    .filter((candidate) =>
      [candidate, legacyT3McpToolName(candidate)].some((known) => name.endsWith(`_${known}`)),
    )
    .toSorted((a, b) => b.length - a.length)[0];
};

/**
 * The stored subject: an AXCode tool, an `axcode` command, or `general` for anything else. An agent names
 * what it had trouble with, such as a bundled CLI; refusing that loses the report, and storing it
 * would send its free text.
 */
export const resolveFeedbackSubject = (value: string, toolNames: ReadonlyArray<string>) => {
  // Agents may still know the command by its old name.
  const subject = value.trim().replace(/^t3(?= |$)/, "axcode");
  if (T3_CLI_COMMANDS.includes(subject)) return subject;
  return resolveT3ToolName(subject, toolNames) ?? "general";
};
