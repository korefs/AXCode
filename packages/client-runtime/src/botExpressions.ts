import type { ClockStore } from "./clock.ts";

export const BOT_EYES = "M92 88v37m45-37v37";
export const BOT_SMILE = "M101 141q13 14 26 0";
export const BOT_LIDS = {
  blink: "M80 108h24m21 0h24",
  closed: "M79 104q13 15 26 0m19 0q13 15 26 0",
  happy: "M79 111q13-19 26 0m19 0q13-19 26 0",
};

export interface BotExpression {
  readonly x: number;
  readonly y: number;
  readonly tilt: number;
  readonly lift: number;
  readonly eyes: "open" | "focus" | keyof typeof BOT_LIDS;
  readonly smile: boolean;
}

const rest: BotExpression = { x: 0, y: 0, tilt: 0, lift: 0, eyes: "open", smile: false };
const left = { ...rest, x: -23, y: 3, tilt: -4, lift: 4 };
const right = { ...rest, x: 22, y: -5, tilt: 4, lift: 7 };
const smile = { ...rest, smile: true, lift: 4 };
const reading = { ...rest, x: -8, y: 12, tilt: 2, lift: -3 };
const blink = { ...rest, eyes: "blink" } as const;

// Hold poses instead of ticking every frame. Short blinks alternate with longer, relaxed closures.
const sequence: ReadonlyArray<readonly [number, BotExpression]> = [
  [350, rest],
  [1240, left],
  [135, { ...left, eyes: "blink" }],
  [1500, right],
  [855, smile],
  [725, { ...smile, eyes: "closed", y: 6, lift: -4, tilt: 3 }],
  [1650, rest],
  [1640, { ...left, x: -15, y: -12, tilt: -6, lift: 8 }],
  [1110, reading],
  [1000, { ...reading, x: 15, eyes: "focus" }],
  [125, blink],
  [190, rest],
  [120, blink],
  [1200, rest],
  [870, { ...smile, eyes: "happy", tilt: -4, lift: 9 }],
  [1280, { ...smile, x: 9, y: -4 }],
  [2180, rest],
];

export const restingFace: ClockStore<BotExpression> = {
  getSnapshot: () => rest,
  subscribe: () => () => {},
};

export function createExpressionClock(seed: number): ClockStore<BotExpression> {
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let index = 0;
  let direction = seed % 2 ? -1 : 1;
  let current = rest;
  const advance = () => {
    index = (index + 1) % sequence.length;
    if (index === 0) direction *= -1;
    const [duration, pose] = sequence[index]!;
    current = direction === 1 ? pose : { ...pose, x: -pose.x, tilt: -pose.tilt };
    schedule(duration);
    for (const notify of listeners) notify();
  };
  const schedule = (duration: number) => {
    const delay = duration < 200 ? duration : duration * (0.94 + (seed % 9) * 0.018);
    // oxlint-disable-next-line effecttsgo/global-timers -- Only mounted, visible faces subscribe to this UI clock.
    timer = setTimeout(advance, delay);
  };
  return {
    getSnapshot: () => current,
    subscribe(notify) {
      if (!listeners.size) schedule(sequence[0]![0]);
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
        if (listeners.size) return;
        clearTimeout(timer);
        index = 0;
        current = rest;
      };
    },
  };
}
