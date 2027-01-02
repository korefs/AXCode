import { msg } from "gt-i18n";
import { botShapes, botObjects } from "./botShapes.ts";
import {
  BOT_EYES,
  BOT_LIDS,
  BOT_SMILE,
  createExpressionClock,
  restingFace,
} from "./botExpressions.ts";
import {
  BotFinish,
  BotShape,
  BotColor,
  RuntimeMode,
  clampManagedRuntimeMode,
} from "@t3tools/contracts";
import type {
  BotExchange,
  OrchestrationV2LinkedSender,
  BotAppearance,
  BotScope,
  ManagedPolicySummary,
  BotAvatar,
  ModelSelection,
  OrchestrationV2AppThread,
  OrchestrationV2ProjectedTurnItem,
  ProjectBot,
  ProjectId,
  ThreadId,
} from "@t3tools/contracts";

export function handoffProjectReason(reason: string, m: import("gt-i18n").M) {
  const repository = /^No project there has this repository \((.+)\)\. Add it there first\.$/.exec(
    reason,
  )?.[1];
  return repository
    ? m(msg`Add the repository ${{ repository }} to a project on the destination machine first.`)
    : reason;
}

export const botMove = {
  title: msg("Move bot to another machine"),
  description: msg(
    "The bot moves with its profile, conversation and code, including unpushed commits and uncommitted changes. This copy becomes read-only.",
  ),
  move: msg("Move bot"),
  add: msg("Add project and move bot"),
  moved: msg("Bot moved"),
  from: msg("Bot moved from"),
  failed: msg("Could not move the bot."),
  continues: (machine: string) => msg`This bot continues on ${{ machine }}`,
  limited: msg("This bot was moved here over a limited link"),
  adopt: msg("Adopt bot"),
  adoptFailed: msg("Could not adopt the bot."),
  limit: msg(
    "Until you adopt this bot, it can only change work started by the original link and cannot use this machine’s links.",
  ),
};
export function botExchangeLabel(direction: BotExchange["direction"]) {
  return direction === "from" ? msg("Message from") : msg("Message to");
}

export function incomingBotExchange(message: {
  readonly id: string;
  readonly senderThreadId?: ThreadId | undefined;
  readonly linkedSender?: OrchestrationV2LinkedSender | undefined;
}): BotExchange | null {
  if (!message.id.startsWith("axteam:") && !message.id.startsWith("axbot:")) return null;
  const sender =
    message.linkedSender ??
    (message.senderThreadId ? { threadId: message.senderThreadId, title: "" } : null);
  return sender ? { direction: "from", ...sender } : null;
}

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

export const BOT_INKS = ["black", "white"] as const;
export const BOT_INK_LABELS = { black: msg("Black"), white: msg("White") };
export const BOT_FINISHES = BotFinish.literals;
export const BOT_FINISH_LABELS = {
  smooth: msg("Smooth"),
  matte: msg("Matte"),
  metallic: msg("Metallic"),
  fluffy: msg("Fluffy"),
};
export const BOT_SHAPE_LABELS = {
  capsule: msg("Upright capsule"),
  shield: msg("Shield"),
  diamond: msg("Diamond"),
  star: msg("Star"),
  controller: msg("Controller"),
  barbell: msg("Barbell"),
  mug: msg("Mug"),
  lightbulb: msg("Lightbulb"),
  chat: msg("Chat"),
  sprout: msg("Sprout"),
  "watering-can": msg("Watering Can"),
  book: msg("Book"),
  brain: msg("Brain"),
  bull: msg("Bull"),
  bunny: msg("Bunny"),
  camera: msg("Camera"),
  cat: msg("Cat"),
  "soft-cloud": msg("Puffy cloud"),
  egg: msg("Egg"),
  ghost: msg("Ghost"),
  magnifier: msg("Magnifier"),
  "paint-brush": msg("Paint Brush"),
  palette: msg("Palette"),
  rocket: msg("Rocket"),
  "witch-hat": msg("Witch Hat"),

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

export function toggleBotProject(scope: BotScope, projectId: ProjectId): BotScope {
  const ids = scope.additionalProjectIds ?? [];
  return {
    ...scope,
    additionalProjectIds: ids.includes(projectId)
      ? ids.filter((id) => id !== projectId)
      : [...ids, projectId],
  };
}

export function setBotBrief(scope: BotScope, enabled: boolean): BotScope {
  if (enabled) return { ...scope, briefTime: scope.briefTime ?? "09:00" };
  const { briefTime: _time, ...next } = scope;
  return next;
}
function validBrief(scope: BotScope | undefined) {
  return scope?.briefTime === undefined || /^([01]\d|2[0-3]):[0-5]\d$/.test(scope.briefTime);
}
export function botScopeForProject(scope: BotScope, primary: ProjectId): BotScope {
  return {
    ...scope,
    additionalProjectIds: scope.additionalProjectIds?.filter((id) => id !== primary),
  };
}

export function botProfileDraft(bot: ProjectBot, title: string, model: ModelSelection) {
  return {
    title,
    scope: bot.scope ?? {},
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
    (draft.avatar.tint !== undefined && !/^#[a-fA-F0-9]{6}$/.test(draft.avatar.tint)) ||
    !validBrief(draft.scope) ||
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
    JSON.stringify(draft.scope) !== JSON.stringify(current.scope) ||
    JSON.stringify(draft.avatar) !== JSON.stringify(current.avatar) ||
    instructions !== current.instructions ||
    JSON.stringify(fallbackModels) !== JSON.stringify(current.models.slice(1));
  const changedModel =
    primary !== current.models[0] && JSON.stringify(primary) !== JSON.stringify(current.models[0]);
  return {
    threadId,
    ...(title === current.title ? {} : { title }),
    ...(changedModel ? { modelSelection: primary } : {}),
    ...(changedProfile
      ? { botProfile: { scope: draft.scope, avatar: draft.avatar, instructions, fallbackModels } }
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
  const { shape, color, finish = "smooth", ink, tint } = botAppearance(avatar);
  const object = Object.hasOwn(botObjects, shape)
    ? botObjects[shape as keyof typeof botObjects]
    : undefined;
  const fill = tint && /^#[a-fA-F0-9]{6}$/.test(tint) ? tint : BOT_PALETTE[color];
  const tone = (factor: number) =>
    "#" +
    [1, 3, 5]
      .map((i) => {
        const v = Number.parseInt(fill.slice(i, i + 2), 16);
        return Math.round(v + (factor > 0 ? 255 - v : v) * factor)
          .toString(16)
          .padStart(2, "0");
      })
      .join("");
  const stops =
    finish === "smooth"
      ? []
      : finish === "metallic"
        ? [
            [0, 0.95],
            [0.18, 0.36],
            [0.36, -0.18],
            [0.47, -0.49],
            [0.51, 0.68],
            [0.65, 0.08],
            [0.87, -0.38],
            [1, 0.54],
          ]
        : [
            [0, 0.38],
            [0.43, 0.03],
            [0.78, -0.09],
            [1, -0.36],
          ];
  return {
    path: object?.path ?? botShapes[shape as keyof typeof botShapes],
    fill,
    finish,
    ink: ink === "white" ? "#fff" : "#15151a",
    stops: stops.map(([offset, amount]) => ({ offset: offset!, color: tone(amount!) })),
    body: object ? "translate(-21 -21) scale(2.7)" : undefined,
    face: object
      ? "translate(" +
        (object.x * 2.7 - 21) +
        " " +
        (object.y * 2.7 - 21) +
        ") scale(" +
        object.spacing / 21 +
        " " +
        object.spacing / 26 +
        ") translate(-114 -107)"
      : undefined,
  };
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
  const { path, fill, finish, body, face, ink, stops } = botArt(avatar);
  const gradient = finish === "metallic" ? "linearGradient" : "radialGradient";
  const attrs =
    finish === "metallic" ? 'x1="30%" y1="0%" x2="65%" y2="100%"' : 'cx="32%" cy="22%" r="82%"';
  const defs = stops.length
    ? `<defs><${gradient} id="coat" ${attrs}>${stops.map((s) => `<stop offset="${s.offset}" stop-color="${s.color}"/>`).join("")}</${gradient}></defs>`
    : "";
  const fur =
    finish === "fluffy"
      ? `<path d="${path}" fill="none" stroke="${fill}" stroke-dasharray="1 1.5 0.8 2" stroke-width="${body ? 3 : 8}"/>`
      : "";
  const { x, y, eyes, smile, tilt, lift } = expression;
  const lids = eyes !== "open" && eyes !== "focus";
  const eyePath = lids ? BOT_LIDS[eyes] : eyes === "focus" ? "M92 98v20m45-20v20" : BOT_EYES;
  const mouth = smile ? `<path d="${BOT_SMILE}" stroke-width="10"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="${BOT_VIEWBOX}"><g transform="translate(0 ${-lift}) rotate(${tilt} 114 141)">${defs}<g transform="${body ?? "translate(0 0)"}">${fur}<path fill="${defs ? "url(#coat)" : fill}" d="${path}" stroke="#111" stroke-opacity=".16" stroke-width="${body ? 1 : 4}"/></g><g transform="${face ?? ""} translate(${x} ${y})" fill="none" stroke="${ink}" stroke-linecap="round"><path d="${eyePath}" stroke-width="${lids ? 12 : 15}"/>${mouth}</g></g></svg>`;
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
    (typeof input.bot.avatar !== "string" &&
      input.bot.avatar.tint !== undefined &&
      !/^#[a-fA-F0-9]{6}$/.test(input.bot.avatar.tint)) ||
    !validBrief(input.bot.scope) ||
    !selection?.model.trim() ||
    selection.orchestration ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.bot.initialReviewTime)
  )
    return null;
  return {
    ...input,
    title,
    bot: {
      ...(input.bot.scope ? { scope: botScopeForProject(input.bot.scope, input.projectId) } : {}),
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
