import {
  botArt,
  BOT_EYES,
  BOT_LIDS,
  BOT_SMILE,
  BOT_VIEWBOX,
  botGaze,
  botExpressionClock,
} from "@t3tools/client-runtime/project-bots";
import { useId, useState, useSyncExternalStore, type CSSProperties } from "react";
import type { BotAvatar as Avatar } from "@t3tools/contracts";

// One pointer subscription per window, including thread pop-outs. Only visible avatars participate.
function gazeTracker(view: Window) {
  const visible = new Set<SVGSVGElement>();
  const reduce = view.matchMedia("(prefers-reduced-motion: reduce)");
  const working = new Map<SVGSVGElement, (active: boolean) => void>();
  let release: number | undefined;
  let frame = 0;
  let count = 0;
  let pointer: { x: number; y: number } | null = null;
  const draw = () => {
    frame = 0;
    const cursor = pointer;
    const positions = [...visible].map((node) => {
      if (!cursor || reduce.matches) return { node, x: 0, y: 0 };
      const rect = node.getBoundingClientRect();
      return {
        node,
        ...botGaze(cursor.x - rect.x - rect.width / 2, cursor.y - rect.y - rect.height / 2),
      };
    });
    for (const { node, x, y } of positions) {
      node.toggleAttribute("data-tracking", release !== undefined);
      node.style.setProperty("--bot-look", "translate(" + x + "px," + y + "px)");
    }
  };
  const schedule = () => {
    if (!frame && visible.size) frame = view.requestAnimationFrame(draw);
  };
  const move = (event: PointerEvent) => {
    if (reduce.matches || !visible.size || event.pointerType === "touch") return;
    pointer = { x: event.clientX, y: event.clientY };
    view.clearTimeout(release);
    release = view.setTimeout(() => {
      release = undefined;
      for (const node of visible) node.removeAttribute("data-tracking");
    }, 1250);
    schedule();
  };
  const reset = () => {
    view.clearTimeout(release);
    release = undefined;
    pointer = null;
    schedule();
  };
  const motionChanged = () => {
    reset();
    for (const [node, active] of working) {
      active(visible.has(node) && !reduce.matches && !view.document.hidden);
    }
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const node = target as SVGSVGElement;
        if (isIntersecting) visible.add(node);
        else visible.delete(node);
        working.get(node)?.(isIntersecting && !reduce.matches && !view.document.hidden);
      }
      schedule();
    },
    { root: view.document },
  );
  view.addEventListener("pointermove", move, { passive: true });
  view.document.addEventListener("pointerleave", reset);
  view.addEventListener("blur", reset);
  reduce.addEventListener("change", motionChanged);
  view.document.addEventListener("visibilitychange", motionChanged);
  return (node: SVGSVGElement, active?: (visible: boolean) => void) => {
    count++;
    if (active) working.set(node, active);
    observer.observe(node);
    return () => {
      observer.unobserve(node);
      working.delete(node);
      visible.delete(node);
      if (--count) return;
      observer.disconnect();
      view.removeEventListener("pointermove", move);
      view.document.removeEventListener("pointerleave", reset);
      view.removeEventListener("blur", reset);
      reduce.removeEventListener("change", motionChanged);
      view.document.removeEventListener("visibilitychange", motionChanged);
      view.clearTimeout(release);
      view.cancelAnimationFrame(frame);
      windows.delete(view);
    };
  };
}

const windows = new WeakMap<Window, ReturnType<typeof gazeTracker>>();
function followPointer(node: SVGSVGElement | null, active?: (visible: boolean) => void) {
  const view = node?.ownerDocument.defaultView;
  if (!node || !view || !("IntersectionObserver" in view)) return;
  let track = windows.get(view);
  if (!track) {
    track = gazeTracker(view);
    windows.set(view, track);
  }
  return track(node, active);
}

export function BotAvatar({
  avatar,
  size = 20,
  working = false,
}: {
  avatar: Avatar;
  size?: number;
  working?: boolean;
}) {
  const { path, fill, face, body, stops, finish, ink } = botArt(avatar);
  const id = useId();
  const fluff = finish === "fluffy";
  const colors = stops.map((stop) => (
    <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
  ));
  const [visible, setVisible] = useState(false);
  const follow = (node: SVGSVGElement | null) =>
    followPointer(node, working ? setVisible : undefined);
  const clock = botExpressionClock(avatar, working && visible);
  const pose = useSyncExternalStore(clock.subscribe, clock.getSnapshot, clock.getSnapshot);
  const closed = pose.eyes !== "open" && pose.eyes !== "focus";
  return (
    <svg
      ref={follow}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox={BOT_VIEWBOX}
      className="ax-bot-face shrink-0"
      data-working={working ? "" : undefined}
      data-eyes={pose.eyes}
      data-smiling={pose.smile ? "" : undefined}
      style={
        working
          ? ({
              "--bot-glance": `translate(${pose.x}px, ${pose.y}px)`,
              "--bot-posture": `translateY(${-pose.lift}px) rotate(${pose.tilt}deg)`,
            } as CSSProperties)
          : undefined
      }
    >
      <g className="ax-bot-body">
        {stops.length > 0 && (
          <defs>
            {finish === "metallic" ? (
              <linearGradient id={id} x1="30%" y1="0%" x2="65%" y2="100%">
                {colors}
              </linearGradient>
            ) : (
              <radialGradient id={id} cx="32%" cy="22%" r="82%">
                {colors}
              </radialGradient>
            )}
            {fluff && (
              <filter
                id={id + "fur"}
                x="-12%"
                y="-12%"
                width="124%"
                height="124%"
                colorInterpolationFilters="sRGB"
              >
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency={body ? ".42" : ".17"}
                  numOctaves="3"
                  seed="7"
                  result="noise"
                />
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="noise"
                  scale={body ? 7 : 18}
                  xChannelSelector="R"
                  yChannelSelector="G"
                  result="edge"
                />
                <feColorMatrix in="noise" type="saturate" values="0" result="grain" />
                <feComposite in="grain" in2="edge" operator="in" result="fibers" />
                <feBlend in="fibers" in2="edge" mode="overlay" />
              </filter>
            )}
          </defs>
        )}
        <path
          transform={body}
          d={path}
          fill={stops.length ? "url(#" + id + ")" : fill}
          filter={fluff ? "url(#" + id + "fur)" : undefined}
          stroke={fluff ? fill : "#111"}
          strokeOpacity={fluff ? 1 : 0.13}
          strokeWidth={body ? 1.2 : 3}
        />
        <g transform={face}>
          <g className="ax-bot-gaze" fill="none" stroke={ink} strokeLinecap="round">
            <path className="ax-bot-eyes" d={BOT_EYES} strokeWidth="15" />
            <path
              className="ax-bot-lids"
              d={closed ? BOT_LIDS[pose.eyes] : BOT_LIDS.blink}
              strokeWidth="12"
            />
            <path
              className="ax-bot-smile"
              style={face ? { opacity: 1 } : undefined}
              d={BOT_SMILE}
              strokeWidth="10"
            />
          </g>
        </g>
      </g>
    </svg>
  );
}
