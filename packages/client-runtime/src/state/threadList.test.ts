import { Atom, AtomRegistry } from "effect/reactivity";
import * as Effect from "effect/Effect";
import { mSource } from "gt-i18n";
import { chooseChiefMachine } from "./chiefMachines.ts";
import { EnvironmentId, ProjectId, ProviderInstanceId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { v2ThreadShell } from "./orchestrationV2TestFixtures.ts";
import {
  type EnvironmentThreadShell,
  presentThreadShell,
  resolveThreadProviderStack,
} from "./models.ts";
import {
  botInbox,
  botNavigation,
  chiefMachines,
  partitionThreadList,
  separateSidebarBots,
} from "./threadList.ts";

function shell(id: string, snoozedUntil: string | null): EnvironmentThreadShell {
  const thread: Partial<EnvironmentThreadShell> = {
    id: ThreadId.make(id),
    environmentId: EnvironmentId.make("env-a"),
    projectId: ProjectId.make("project-a"),
    title: id,
    updatedAt: "2026-04-10T00:00:00.000Z",
    archivedAt: null,
    lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: ThreadId.make(id) },
    snoozedUntil,
  };
  return thread as EnvironmentThreadShell;
}

it("shows only a bot's selected provider when idle and the serving provider during a run", () => {
  const first = ProviderInstanceId.make("codex");
  const second = ProviderInstanceId.make("claudeAgent");
  const thread = {
    ...shell("bot", null),
    botAvatar: "iris" as const,
    providerInstanceHistory: [first, second],
    modelSelection: { instanceId: second, model: "model" },
    runtime: {
      status: "idle" as const,
      activeRunId: null,
      providerInstanceId: first,
      providerName: null,
      lastError: null,
      updatedAt: "2026-04-10T12:00:00.000Z",
    },
  };
  expect(resolveThreadProviderStack(thread)).toEqual([second]);
  expect(
    resolveThreadProviderStack({
      ...thread,
      runtime: { ...thread.runtime, status: "running" },
    }),
  ).toEqual([first]);
  expect(resolveThreadProviderStack({ ...thread, botAvatar: undefined, runtime: null })).toEqual([
    first,
    second,
  ]);
});

it("keeps cached system AxBots out of the regular bot list across machines", () => {
  const cached = {
    ...v2ThreadShell,
    title: "AxBot",
    createdBy: "system" as const,
    creationSource: "server" as const,
    botAvatar: { shape: "hex", color: "white" } as const,
  };
  const desktop = presentThreadShell(EnvironmentId.make("desktop"), {
    ...cached,
    botScope: { chiefOfStaff: true },
  });
  const mac = presentThreadShell(EnvironmentId.make("mac"), cached);
  const vps = presentThreadShell(EnvironmentId.make("vps"), cached);
  const custom = presentThreadShell(EnvironmentId.make("other"), { ...cached, createdBy: "user" });
  const nav = botNavigation([desktop, mac, vps, custom], [], "all", false, false, mSource);
  expect(nav.chiefs).toHaveLength(1);
  expect(nav.threads).toEqual([custom]);
  expect(nav.machines).toHaveLength(3);
});

it("keeps pending bot requests in the inbox while bots are collapsed and searchable", () => {
  const bot = { ...shell("dev", null), botAvatar: "iris" as const, hasPendingApprovals: true };
  const chat = shell("chat", null);
  const threads = [bot, chat];
  expect(botNavigation(threads, [], "all", true, false, mSource).threads).toEqual([chat]);
  expect(botNavigation(threads, [], "all", true, true, mSource).threads).toEqual(threads);
  expect(botInbox(threads, null, mSource)).toMatchObject({
    unread: true,
    items: [{ thread: bot }],
  });
  expect(botInbox(threads, EnvironmentId.make("elsewhere"), mSource)).toMatchObject({
    unread: false,
    items: [{ thread: null }],
  });
});

it("picks one chief independent of connection order and never silently switches after a move", () => {
  const first = {
    ...shell("mac", null),
    botAvatar: "mint" as const,
    botScope: { chiefOfStaff: true },
    createdAt: "2026-01-01",
  };
  const second = { ...first, environmentId: EnvironmentId.make("vps"), createdAt: "2026-01-02" };
  expect(chiefMachines([second, first]).chiefs).toEqual([first]);
  const moved = {
    ...first,
    botScope: {
      ...first.botScope,
      chiefHome: { environmentId: second.environmentId, revision: 1 },
    },
  };
  expect(chiefMachines([moved, second]).chiefs).toEqual([second]);
  expect(chiefMachines([moved]).chiefs).toEqual([]);
});
it.each(["Mac", "VPS"])(
  "identifies a memory-only %s before writing either chief",
  async (legacy) => {
    const machines = ["Mac", "VPS"].map((name, i) => ({
      ...shell(name, null),
      environmentId: EnvironmentId.make(name),
      botAvatar: "mint" as const,
      botScope: { chiefOfStaff: true },
      createdAt: "2026-01-0" + (i + 1),
    }));
    const registry = AtomRegistry.make();
    const errors: string[] = [];
    try {
      await chooseChiefMachine({
        newTransferId: () => "unused",
        id: "chief:move:VPS",
        machines,
        registry,
        m: mSource,
        labels: new Map(machines.map((t) => [t.environmentId, t.title + " host"])),
        access: {
          label: "memory",
          permissionAtom: () => Atom.make(true),
          run: (_, { environmentId, input }) => {
            expect(input.exportChief).toBe(true);
            return Effect.succeed({
              engine: "off" as const,
              text: "",
              ...(environmentId === legacy
                ? {}
                : { chief: { profile: { avatar: "mint" as const }, title: "AxBot", history: [] } }),
            });
          },
        },
        update: { label: "update", run: () => Effect.die("unexpected write") },
        error: (message) => errors.push(message),
        confirm: () => {
          throw new Error("unexpected confirmation");
        },
        open: () => {
          throw new Error("unexpected navigation");
        },
      });
      expect(errors).toEqual([expect.stringContaining(legacy + " host")]);
      expect(errors[0]).toContain("0.7.0");
    } finally {
      registry.dispose();
    }
  },
);
it.each([
  "success",
  "reject",
  "lost-prepare",
  "lost-import",
  "lost-finalize",
  "double-click",
  "rival-prepare",
] as const)("keeps a single active chief across a transfer and return (%s)", async (fault) => {
  const registry = AtomRegistry.make();
  const mac = EnvironmentId.make("mac");
  const vps = EnvironmentId.make("vps");
  const states = new Map(
    [mac, vps, EnvironmentId.make("desktop")].map((id, i) => [
      id,
      {
        ...shell(id, null),
        environmentId: id,
        createdAt: "2026-01-0" + (i + 1),
        modelSelection: {
          instanceId: ProviderInstanceId.make("codex"),
          model: i === 0 ? "source" : "previous",
        },
        botAvatar: "mint" as const,
        botScope: {
          chiefOfStaff: true,
          monitorTeam: i === 0,
          ...(i === 0 ? { briefTime: "07:00" } : {}),
        },
      } satisfies EnvironmentThreadShell,
    ]),
  );
  const notes = new Map([
    [mac, "local"],
    [vps, "remote"],
  ]);
  const errors: string[] = [];
  const opened: EnvironmentId[] = [];
  const active: number[] = [];
  let writes = 0;
  const move = (destination: EnvironmentId) =>
    chooseChiefMachine({
      newTransferId: () => String(writes),
      id: "chief:move:" + destination,
      machines: [...states.values()].map((state) => ({ ...state })),
      labels: new Map(),
      registry,
      m: mSource,
      access: {
        label: "memory",
        permissionAtom: () => Atom.make(true),
        run: (_, { environmentId, input }) => {
          const t = states.get(environmentId)!;
          if (input.update) {
            expect(input.update.previous).toBe(notes.get(environmentId));
            notes.set(environmentId, input.update.text);
          }
          return Effect.succeed({
            engine: "etch" as const,
            text: notes.get(environmentId) ?? "",
            chief: {
              profile: { avatar: t.botAvatar, scope: t.botScope },
              title: "AxBot",
              history: [],
            },
          });
        },
      },
      update: {
        label: "metadata",
        run: (_, { environmentId, input }) => {
          if (input.modelSelection) {
            Object.assign(states.get(environmentId)!, { modelSelection: input.modelSelection });
            return Effect.void;
          }
          writes++;
          if (fault === "reject" && writes === 2) return Effect.fail("refused");
          const t = states.get(environmentId)!;
          Object.assign(t, { botScope: input.botProfile!.scope });
          if (fault === "rival-prepare" && writes === 1) {
            Object.assign(t, {
              botScope: {
                ...t.botScope,
                chiefHome: { ...input.botProfile!.scope!.chiefHome, transferId: "winner" },
              },
            });
            return Effect.fail("another client prepared this move");
          }
          active.push([...states.values()].filter((s) => s.botScope.monitorTeam).length);
          if (fault === ["", "lost-prepare", "lost-import", "lost-finalize"][writes])
            return Effect.fail("lost reply");
          return Effect.void;
        },
      },
      confirm: () => Promise.resolve(true),
      error: (message) => errors.push(message),
      open: (thread) => opened.push(thread.environmentId),
    });
  try {
    await Promise.all([move(vps), fault === "double-click" && move(vps)]);
    const elected = () =>
      chiefMachines([...states.values()].reverse()).chiefs.map((t) => t.environmentId);
    if (fault === "rival-prepare") {
      expect(errors).toHaveLength(1);
      expect(writes).toBe(1);
      expect(notes.get(vps)).toBe("remote");
      expect(opened).toEqual([]);
      return;
    }
    if (fault === "reject") {
      expect(elected()).toEqual([mac]);
      expect(errors).toHaveLength(1);
      expect(notes.get(vps)).toBe("remote");
      expect(states.get(vps)?.modelSelection.model).toBe("previous");
      expect(states.get(mac)?.botScope.briefTime).toBe("07:00");
      await move(vps);
    } else expect(errors).toEqual([]);
    expect(elected()).toEqual([vps]);
    expect(opened).toEqual([vps]);
    expect(states.get(vps)?.modelSelection.model).toBe("source");
    expect(states.get(vps)?.botScope.briefTime).toBe("07:00");
    expect(notes.get(vps)).toBe("remote\nlocal");
    await move(mac);
    expect(elected()).toEqual([mac]);
    expect(opened).toEqual([vps, mac]);
    expect(notes.get(mac)).toBe("local\nremote");
    expect(Math.max(...active)).toBe(1);
    expect(active.at(-1)).toBe(1);
  } finally {
    registry.dispose();
  }
});
describe("partitionThreadList", () => {
  it("scopes bots independently by secondary project and environment", () => {
    const bot = {
      ...shell("bot", null),
      botAvatar: "iris" as const,
      botScope: { additionalProjectIds: [ProjectId.make("b")] },
    };
    const chat = shell("chat", null);
    const result = separateSidebarBots(
      partitionThreadList({
        threads: [bot, { ...bot, environmentId: EnvironmentId.make("other") }, chat],
        now: "2026-04-10T00:00:00.000Z",
        scopedProjectKeys: new Set(["env-a:project-a"]),
        botProjectKeys: new Set(["env-a:b"]),
      }),
    );
    expect(result.botThreads).toEqual([bot]);
    expect(result.activeThreads).toEqual([chat]);
  });
  it("keeps bots above chats in the same order through send, work and completion", () => {
    const now = "2026-04-10T12:00:00.000Z";
    const first = {
      ...shell("first", "2026-05-01T12:00:00.000Z"),
      settledOverride: "settled" as const,
      botAvatar: "mint" as const,
      createdAt: "2026-04-10T08:00:00.000Z",
    };
    const second = {
      ...shell("second", null),
      botAvatar: "rose" as const,
      createdAt: now,
      latestUserMessageAt: now,
    };
    for (const busy of [false, true, false]) {
      const list = partitionThreadList({
        threads: [shell("chat", null), second, shell("work", null), first],
        now,
        workingShelfEnabled: true,
        isWorking: (t) => t.id === "work" || (t === second && busy),
        inboxReturnAt: (t) => (t === second && !busy ? Date.parse(now) : undefined),
      });
      expect(list.activeThreads.map((t) => t.id)).toEqual(["first", "second", "chat"]);
      expect(list.workingThreads.map((t) => t.id)).toEqual(["work"]);
      const sidebar = separateSidebarBots(list);
      expect(sidebar.botThreads).toEqual([first, second]);
      expect(sidebar.activeThreads.map((t) => t.id)).toEqual(["chat"]);
    }
  });

  it("orders snoozed threads by wake time, missing or invalid wakes first, ties in input order", () => {
    const partition = partitionThreadList({
      threads: [
        shell("late", "2026-04-12T09:00:00.000Z"),
        shell("tie-a", "2026-04-11T09:00:00.000Z"),
        shell("invalid", "not a date"),
        shell("early", "2026-04-10T13:00:00.000Z"),
        shell("tie-b", "2026-04-11T09:00:00.000Z"),
        shell("missing", null),
      ],
      now: "2026-04-10T12:00:00.000Z",
      overrideThread: (thread) => ({ section: "snoozed", thread }),
    });

    expect(partition.snoozedThreads.map((thread) => thread.id)).toEqual([
      "invalid",
      "missing",
      "early",
      "tie-a",
      "tie-b",
      "late",
    ]);
  });
});
