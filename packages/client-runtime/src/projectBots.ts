import { msg } from "gt-i18n";
import { botShapes } from "./botShapes.ts";
import {
  BOT_EYES,
  BOT_LIDS,
  BOT_SMILE,
  createExpressionClock,
  restingFace,
} from "./botExpressions.ts";
import { BotShape, BotColor, RuntimeMode, clampManagedRuntimeMode } from "@t3tools/contracts";
import type {
  BotAppearance,
  ManagedPolicySummary,
  BotAvatar,
  ModelSelection,
  OrchestrationV2AppThread,
  OrchestrationV2ProjectedTurnItem,
  ProjectBot,
  ProjectId,
  ThreadId,
} from "@t3tools/contracts";

const BOT_NAMES = [
  "Ada",
  "Alex",
  "Alina",
  "Amara",
  "André",
  "Ari",
  "Aurora",
  "Bento",
  "Bia",
  "Caio",
  "Cora",
  "Dante",
  "Davi",
  "Dora",
  "Eli",
  "Elisa",
  "Emi",
  "Enzo",
  "Eva",
  "Felix",
  "Flora",
  "Gael",
  "Hana",
  "Hugo",
  "Íris",
  "Isa",
  "Kai",
  "Leo",
  "Lia",
  "Luna",
  "Maia",
  "Milo",
  "Mira",
  "Nico",
  "Nina",
  "Noah",
  "Olívia",
  "Otto",
  "Ravi",
  "Rosa",
  "Rui",
  "Sam",
  "Sofia",
  "Sol",
  "Theo",
  "Tom",
  "Vera",
  "Vic",
  "Yuri",
  "Zoe",
];

export function randomBotName(
  threads: ReadonlyArray<
    Pick<import("./state/shell.ts").EnvironmentThreadShell, "botAvatar" | "title">
  >,
  current = "",
) {
  const normalize = (name: string) => name.trim().toLowerCase();
  const used = new Set(
    threads.filter((thread) => thread.botAvatar).map((thread) => normalize(thread.title)),
  );
  used.add(normalize(current));
  const available = BOT_NAMES.filter((name) => !used.has(normalize(name)));
  const pool = available.length ? available : BOT_NAMES;
  // oxlint-disable-next-line effecttsgo/global-random -- A local, editable form suggestion is picked outside the Effect runtime.
  const name = pool[Math.floor(Math.random() * pool.length)]!;
  if (available.length) return name;
  let suffix = 2;
  while (used.has(normalize(name + " " + suffix))) suffix++;
  return name + " " + suffix;
}

const BOT_THOUGHTS = [
  msg("Thinking it over"),
  msg("Reflecting"),
  msg("Working on it"),
  msg("Connecting the dots"),
  msg("Thinking through the details"),
  msg("Gathering my thoughts"),
  msg("Putting the pieces together"),
];

export function botActivityLabel(state: { working: boolean; approval: boolean; input: boolean }) {
  if (state.approval) return msg("Waiting for approval");
  if (state.input) return msg("Waiting for your reply");
  return state.working ? msg("Working") : msg("Available");
}

export function botWorkspaceLines(
  thread: Pick<OrchestrationV2AppThread, "branch" | "modelSelection">,
  project: string | undefined,
  environment: string | null,
  models: readonly { selection: ModelSelection; providerLabel: string; label: string }[],
) {
  const current = models.find(
    ({ selection }) =>
      selection.instanceId === thread.modelSelection.instanceId &&
      selection.model === thread.modelSelection.model,
  );
  return [
    [project, thread.branch].filter(Boolean).join(" · "),
    environment,
    current ? `${current.providerLabel} · ${current.label}` : thread.modelSelection.model,
  ].filter((line): line is string => !!line);
}

export function recentBotActions(rows: readonly OrchestrationV2ProjectedTurnItem[]) {
  const result: OrchestrationV2ProjectedTurnItem[] = [];
  for (let i = rows.length - 1; i >= 0 && result.length < 4; i--) {
    const row = rows[i]!;
    switch (row.item.type) {
      case "command_execution":
      case "dynamic_tool":
      case "file_change":
      case "file_search":
      case "web_search":
      case "subagent":
        result.push(row);
        break;
    }
  }
  return result;
}

export const BOT_THOUGHT_INTERVAL_MS = 5000;

// The random run ID gives each turn a stable order, including across stream updates.
export function botThinkingPhrase(seed: string, step: number) {
  let hash = 0;
  for (const character of seed) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  const phrases = [...BOT_THOUGHTS];
  for (let end = phrases.length - 1; end > 0; end--) {
    const index = hash % (end + 1);
    [phrases[index], phrases[end]] = [phrases[end]!, phrases[index]!];
    hash = Math.floor(hash / (end + 1));
  }
  return phrases[step % phrases.length]!;
}

export const BOT_SHAPES = BotShape.literals;
export const BOT_COLORS = BotColor.literals;
export const DEFAULT_BOT_APPEARANCE: BotAppearance = { shape: "cloud", color: "violet" };

export const BOT_SHAPE_LABELS = {
  cloud: msg("Cloud"),
  wedge: msg("Wedge"),
  hex: msg("Hexagon"),
  teardrop: msg("Teardrop"),
  tablet: msg("Capsule"),
  squircle: msg("Rounded square"),
  pebble: msg("Pebble"),
  blob: msg("Round"),
};
export const BOT_COLOR_LABELS = {
  violet: msg("Violet"),
  blue: msg("Blue"),
  cyan: msg("Cyan"),
  green: msg("Green"),
  yellow: msg("Gold"),
  orange: msg("Orange"),
  red: msg("Red"),
  magenta: msg("Pink"),
  brown: msg("Bronze"),
  gray: msg("Gray"),
  white: msg("White"),
};

// Rakazo's palette, shared by the picker, conversation and both native clients.
export const BOT_PALETTE = {
  violet: "#A97EFE",
  blue: "#2A92FE",
  cyan: "#1CC3B0",
  green: "#00C972",
  yellow: "#FFAF38",
  orange: "#FF781C",
  red: "#FF3E51",
  magenta: "#FF5EB1",
  brown: "#A27952",
  gray: "#94A3B8",
  white: "#FFFFFF",
} satisfies Record<BotAppearance["color"], string>;

const legacyAvatars = {
  iris: DEFAULT_BOT_APPEARANCE,
  rose: { shape: "teardrop", color: "magenta" },
  sky: { shape: "squircle", color: "blue" },
  mint: { shape: "hex", color: "cyan" },
  amber: { shape: "wedge", color: "yellow" },
} satisfies Record<Extract<BotAvatar, string>, BotAppearance>;

function botAppearance(avatar: BotAvatar): BotAppearance {
  return typeof avatar === "string" ? legacyAvatars[avatar] : avatar;
}

export function botBubbleWidth(width: number) {
  return Math.floor(Math.min(width * 0.9, Math.max(width * 0.585, 368)));
}

export function botProfileDraft(bot: ProjectBot, title: string, model: ModelSelection) {
  return {
    title,
    avatar: botAppearance(bot.avatar),
    instructions: bot.instructions ?? "",
    models: [model, ...(bot.fallbackModels ?? [])],
  };
}

export function botProfileUpdate(
  threadId: ThreadId,
  draft: ReturnType<typeof botProfileDraft>,
  current: ReturnType<typeof botProfileDraft>,
) {
  const [primary, ...fallbackModels] = draft.models;
  const title = draft.title.trim();
  if (
    !title ||
    !primary ||
    title.length > 80 ||
    draft.instructions.length > 2000 ||
    draft.models.some(
      (item, index) =>
        item.orchestration ||
        draft.models.findIndex(
          (other) => item.instanceId === other.instanceId && item.model === other.model,
        ) !== index,
    )
  )
    return null;
  const instructions = draft.instructions.trim();
  const changedProfile =
    draft.avatar.shape !== current.avatar.shape ||
    draft.avatar.color !== current.avatar.color ||
    instructions !== current.instructions ||
    JSON.stringify(fallbackModels) !== JSON.stringify(current.models.slice(1));
  const changedModel =
    primary !== current.models[0] && JSON.stringify(primary) !== JSON.stringify(current.models[0]);
  return {
    threadId,
    ...(title === current.title ? {} : { title }),
    ...(changedModel ? { modelSelection: primary } : {}),
    ...(changedProfile
      ? { botProfile: { avatar: draft.avatar, instructions, fallbackModels } }
      : {}),
  };
}

export function botModelChoices<
  T extends { selection: ModelSelection; key: string; providerLabel: string; label: string },
>(choices: readonly T[], models: readonly ModelSelection[], index: number) {
  return choices
    .filter(
      ({ selection }) =>
        !selection.orchestration &&
        !models.some(
          (m, i) =>
            i !== index && m.instanceId === selection.instanceId && m.model === selection.model,
        ),
    )
    .map((choice) => ({
      id: choice.key,
      title: choice.providerLabel + " · " + choice.label,
      selection: choice.selection,
      selected:
        models[index]?.instanceId === choice.selection.instanceId &&
        models[index]?.model === choice.selection.model,
    }));
}

export function botArt(avatar: BotAvatar) {
  const { shape, color } = botAppearance(avatar);
  return { path: botShapes[shape], fill: BOT_PALETTE[color] };
}

export { BOT_EYES, BOT_LIDS, BOT_SMILE };
export const BOT_VIEWBOX = "-15 -15 259 259";
export function botGaze(dx: number, dy: number) {
  const distance = Math.max(92, Math.hypot(dx, dy));
  return { x: Math.round((dx * 18) / distance), y: Math.round((dy * 13) / distance) };
}

// A bot's header, sidebar and activity indicator share a single timeline.
const faces = new Map<number, ReturnType<typeof createExpressionClock>>();
export function botExpressionClock(avatar: BotAvatar, active: boolean) {
  if (!active) return restingFace;
  const { shape, color } = botAppearance(avatar);
  const seed = BOT_SHAPES.indexOf(shape) * BOT_COLORS.length + BOT_COLORS.indexOf(color);
  let clock = faces.get(seed);
  if (!clock) {
    clock = createExpressionClock(seed);
    faces.set(seed, clock);
  }
  return clock;
}

export function botIconXml(avatar: BotAvatar, expression = restingFace.getSnapshot()) {
  const { path, fill } = botArt(avatar);
  const { x, y, eyes, smile, tilt, lift } = expression;
  const lids = eyes !== "open" && eyes !== "focus";
  const eyePath = lids ? BOT_LIDS[eyes] : eyes === "focus" ? "M92 98v20m45-20v20" : BOT_EYES;
  const mouth = smile ? `<path d="${BOT_SMILE}" stroke-width="10"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="${BOT_VIEWBOX}"><g transform="translate(0 ${-lift}) rotate(${tilt} 114 141)"><path fill="${fill}" d="${path}" stroke="#111" stroke-opacity=".16" stroke-width="4"/><g transform="translate(${x} ${y})" fill="none" stroke="#15151a" stroke-linecap="round"><path d="${eyePath}" stroke-width="${lids ? 12 : 15}"/>${mouth}</g></g></svg>`;
}

export function botRuntimeModes(
  supported: readonly RuntimeMode[] | undefined,
  policy: ManagedPolicySummary | undefined,
) {
  return RuntimeMode.literals.filter(
    (mode) =>
      (!supported?.length || supported.includes(mode)) &&
      clampManagedRuntimeMode(policy, mode) === mode,
  );
}

export const DEFAULT_REVIEW_TIME = "22:00";

export function projectBotInput(input: {
  threadId: ThreadId;
  projectId: ProjectId;
  title: string;
  bot: ProjectBot;
  modelSelection: ModelSelection | null;
  runtimeMode: RuntimeMode;
  creationSource: "mobile" | "web";
}) {
  const title = input.title.trim();
  const instructions = input.bot.instructions?.trim() ?? "";
  const selection = input.modelSelection;
  if (
    !title ||
    title.length > 80 ||
    instructions.length > 2000 ||
    !selection?.model.trim() ||
    selection.orchestration ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.bot.initialReviewTime)
  )
    return null;
  return {
    ...input,
    title,
    bot: {
      avatar: input.bot.avatar,
      initialReviewTime: input.bot.initialReviewTime,
      ...(instructions ? { instructions } : {}),
    },
    modelSelection: selection,
    interactionMode: "default" as const,
    branch: null,
    worktreePath: null,
  };
}

export const MEMORY_OPTIONS = [
  { value: "etch", title: msg("Etch"), description: msg("Local memory with project search.") },
  { value: "engram", title: msg("Engram"), description: msg("Local SQLite memory.") },
  { value: "basic-memory", title: msg("Basic Memory"), description: msg("Local Markdown notes.") },
  { value: "off", title: msg("Off"), description: msg("Do not read or write agent memory.") },
] as const;
