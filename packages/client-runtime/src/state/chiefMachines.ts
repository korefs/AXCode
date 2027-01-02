import type {
  BotScope,
  EnvironmentId,
  OrchestrationV2RpcSchemas,
  ThreadId,
} from "@t3tools/contracts";
import { modelSelectionsEqual } from "@t3tools/shared/model";
import { Atom, type AtomRegistry } from "effect/reactivity";
import { msg, type M } from "gt-i18n";
import type { UpdateThreadMetadataInput } from "../operations/commands.ts";
import { runAtomCommand, type AtomCommand } from "./runtime.ts";
import type { EnvironmentThreadShell as Shell } from "./models.ts";
import { isThreadWorking } from "./threadInbox.ts";

type Memory = typeof OrchestrationV2RpcSchemas.botMemory;
type Command<T, A> = AtomCommand<{ environmentId: EnvironmentId; input: T }, A, unknown>;
type Target = { environmentId: EnvironmentId; threadId: ThreadId; destination: EnvironmentId };
export const chiefTargetAtom = Atom.make<Target | null>(null).pipe(Atom.keepAlive);
export function chiefMachines(threads: readonly Shell[]) {
  const machines = threads
    .filter((t) => !t.archivedAt && t.botAvatar && t.botScope?.chiefOfStaff)
    .sort(
      (a, b) =>
        (b.botScope?.chiefHome?.revision ?? 0) - (a.botScope?.chiefHome?.revision ?? 0) ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.environmentId.localeCompare(b.environmentId),
    );
  const elected = machines[0];
  const home = elected?.botScope?.chiefHome?.environmentId ?? elected?.environmentId;
  const chiefs = machines.filter((t) => t.environmentId === home).slice(0, 1);
  return { machines, chiefs, home };
}
export function chiefMenu(
  machines: readonly Shell[],
  labels: ReadonlyMap<EnvironmentId, string>,
  target: Target | null,
  m: M,
) {
  const {
    chiefs: [chief],
  } = chiefMachines(machines);
  if (!chief || labels.size < 2) return [];
  const selected =
    target?.environmentId === chief.environmentId && target.threadId === chief.id
      ? target.destination
      : null;
  return [
    {
      id: "chief:run" as const,
      label: m(msg("Run on")),
      children: [
        { id: "chief:auto" as const, label: m(msg("Automatic")), checked: !selected },
        ...Array.from(labels, ([environmentId, label]) => ({
          id: `chief:run:${environmentId}` as const,
          label,
          checked: selected === environmentId,
        })),
      ],
    },
    {
      id: "chief:move" as const,
      label: m(msg("Change primary machine")),
      children: machines
        .filter((t) => t !== chief)
        .map((t) => ({
          id: `chief:move:${t.environmentId}` as const,
          label: labels.get(t.environmentId) ?? t.environmentId,
        })),
    },
  ].filter((group) => group.children.length > 0);
}
export function chiefMachineLabel(
  chief: Shell,
  labels: ReadonlyMap<EnvironmentId, string>,
  target: Target | null,
  m: M,
) {
  const destination =
    target?.environmentId === chief.environmentId && target.threadId === chief.id
      ? target.destination
      : null;
  if (destination && labels.has(destination)) return labels.get(destination)!;
  return [labels.get(chief.environmentId), m(msg("Automatic"))].filter(Boolean).join(" · ");
}
export function chiefLabels(
  machines: readonly Shell[],
  labels: ReadonlyMap<EnvironmentId, string>,
  linked: ReadonlyMap<EnvironmentId, string>,
) {
  const result = new Map(linked);
  for (const t of machines)
    result.set(t.environmentId, labels.get(t.environmentId) ?? t.environmentId);
  return result;
}
const moving = new WeakSet<AtomRegistry.AtomRegistry>();

type Choice = {
  newTransferId: () => string;
  id: string;
  machines: readonly Shell[];
  labels: ReadonlyMap<EnvironmentId, string>;
  m: M;
  registry: AtomRegistry.AtomRegistry;
  access: Command<Memory["input"]["Type"], Memory["output"]["Type"]> & {
    permissionAtom: (id: EnvironmentId) => Atom.Atom<boolean>;
  };
  update: Command<UpdateThreadMetadataInput, unknown>;
  confirm: (message: string) => Promise<boolean>;
  error: (message: string) => void;
  open: (thread: Shell) => void;
};

export async function chooseChiefMachine(input: Choice) {
  if (!input.id.startsWith("chief:move:")) return applyChoice(input);
  if (moving.has(input.registry)) return;
  moving.add(input.registry);
  try {
    await applyChoice(input);
  } finally {
    moving.delete(input.registry);
  }
}

async function applyChoice(input: Choice) {
  const { id, machines, labels, m, registry, access, update, confirm, error, open } = input;
  const {
    chiefs: [source],
  } = chiefMachines(machines);
  if (!source) return;
  const dest = machines.find((t) => id === "chief:move:" + t.environmentId);
  if (id === "chief:auto" || id.startsWith("chief:run:")) {
    const destination = Array.from(labels.keys()).find((key) => id === "chief:run:" + key);
    if (!destination && id !== "chief:auto") return;
    registry.set(
      chiefTargetAtom,
      destination
        ? {
            environmentId: source.environmentId,
            threadId: source.id,
            destination,
          }
        : null,
    );
    open(source);
    return;
  }
  if (!dest || dest === source) return;
  const failed = m(msg("Could not transfer AxBot. Check both connections and permissions."));
  const machineName = (t: Shell) => labels.get(t.environmentId) ?? t.environmentId;
  for (const t of [source, dest]) {
    if (!registry.get(access.permissionAtom(t.environmentId))) return error(failed);
    if (
      isThreadWorking(t) ||
      t.hasPendingUserInput ||
      t.pendingSubagentRequest != null ||
      t.runtime?.activeRunId ||
      t.hasPendingApprovals
    ) {
      return error(
        m(
          msg`Wait for AxBot to finish or resolve pending requests on ${{ machine: machineName(t) }} before transferring.`,
        ),
      );
    }
  }
  const read = (t: Shell) =>
    runAtomCommand(registry, access, {
      environmentId: t.environmentId,
      input: { threadId: t.id, exportChief: true },
    });
  const [from, to] = await Promise.all([read(source), read(dest)]);
  if (from._tag === "Failure" || to._tag === "Failure") return error(failed);
  const a = from.value.chief;
  const b = to.value.chief;
  // Servers before 0.7.0 accept botMemory but silently ignore exportChief.
  if (!a || !b) {
    const machines = [!a && machineName(source), !b && machineName(dest)]
      .filter(Boolean)
      .join(", ");
    return error(
      m(
        msg`To transfer AxBot, update the AXCode server on ${{ machines }} to version 0.7.0 or later.`,
      ),
    );
  }
  const sameHome = (left: BotScope | undefined, right: BotScope | undefined) =>
    left?.chiefHome?.environmentId === right?.chiefHome?.environmentId &&
    left?.chiefHome?.transferId === right?.chiefHome?.transferId &&
    left?.chiefHome?.revision === right?.chiefHome?.revision &&
    left?.chiefHome?.pendingDestination === right?.chiefHome?.pendingDestination;
  if (!sameHome(a.profile.scope, source.botScope) || !sameHome(b.profile.scope, dest.botScope))
    return error(failed);
  const existing = new Set(to.value.text.split("\n"));
  const merged = [
    to.value.text,
    ...from.value.text.split("\n").filter((line) => !existing.has(line)),
  ]
    .filter(Boolean)
    .join("\n")
    .trim();
  if (merged.length > 2800 || (merged && to.value.engine === "off"))
    return error(
      m(msg("Enable memory on the destination and keep combined notes under 2,800 characters.")),
    );
  const name = machineName(dest);
  if (
    !(await confirm(
      m(msg`Move AxBot to ${{ name }}?`) +
        "\n\n" +
        m(
          msg`Merge ${{ count: a.history.length }} text messages and memory with the existing conversation. Replace the name, avatar, model, instructions, daily brief and monitoring. Files, other schedules and the original conversation stay on their machines.`,
        ),
    ))
  )
    return;
  const transferId = input.newTransferId();
  const pending = {
    transferId,
    pendingDestination: dest.environmentId,
    environmentId: source.environmentId,
    revision: Math.max(...machines.map((t) => t.botScope?.chiefHome?.revision ?? 0)) + 1,
  };
  const chiefHome = {
    transferId,
    environmentId: dest.environmentId,
    revision: pending.revision + 1,
  };
  // Stop the old routines before starting the new ones. A lost reply can follow a committed write.
  const pointSource = (home: NonNullable<BotScope["chiefHome"]>) =>
    runAtomCommand(registry, update, {
      environmentId: source.environmentId,
      input: {
        threadId: source.id,
        botProfile: { ...a.profile, scope: { chiefOfStaff: true, chiefHome: home } },
      },
    });
  const paused = await pointSource(pending);
  if (paused._tag === "Failure") {
    const current = await read(source);
    if (
      current._tag === "Failure" ||
      !sameHome(current.value.chief?.profile.scope, { chiefHome: pending })
    ) {
      return error(failed);
    }
  }
  const restore = () =>
    runAtomCommand(registry, update, {
      environmentId: source.environmentId,
      input: {
        threadId: source.id,
        botProfile: {
          ...a.profile,
          scope: {
            ...a.profile.scope,
            chiefOfStaff: true,
            chiefHome: {
              transferId,
              environmentId: source.environmentId,
              revision: chiefHome.revision + 1,
            },
          },
        },
      },
    });
  if (merged !== to.value.text) {
    const saved = await runAtomCommand(registry, access, {
      environmentId: dest.environmentId,
      input: {
        threadId: dest.id,
        update: { previous: to.value.text, text: merged, engine: to.value.engine },
      },
    });
    if (saved._tag === "Failure") {
      await restore();
      return error(failed);
    }
  }
  const undoMemory = async () => {
    if (merged !== to.value.text)
      await runAtomCommand(registry, access, {
        environmentId: dest.environmentId,
        input: {
          threadId: dest.id,
          update: { engine: to.value.engine, previous: merged, text: to.value.text },
        },
      });
  };

  const setModel = (modelSelection: Shell["modelSelection"]) =>
    runAtomCommand(registry, update, {
      environmentId: dest.environmentId,
      input: { threadId: dest.id, modelSelection },
    });
  const changeModel = !modelSelectionsEqual(source.modelSelection, dest.modelSelection);
  if (changeModel && (await setModel(source.modelSelection))._tag === "Failure") {
    await undoMemory();
    await restore();
    return error(failed);
  }

  const result = await runAtomCommand(registry, update, {
    environmentId: dest.environmentId,
    input: {
      threadId: dest.id,
      title: a.title,
      chiefHistory: a.history,
      botProfile: {
        avatar: a.profile.avatar,
        instructions: a.profile.instructions,
        fallbackModels: a.profile.fallbackModels,
        scope: {
          chiefOfStaff: true,
          chiefHome,
          briefTime: a.profile.scope?.briefTime,
          monitorTeam: a.profile.scope?.monitorTeam,
        },
      },
    },
  });
  if (result._tag === "Failure") {
    const current = await read(dest);
    if (current._tag === "Failure" || !current.value.chief) return error(failed);
    const scope = current.value.chief.profile.scope;
    if (!sameHome(scope, { chiefHome })) {
      if (sameHome(scope, b.profile.scope)) {
        if (changeModel) await setModel(dest.modelSelection);
        await undoMemory();
        await restore();
      }
      return error(failed);
    }
  }
  registry.set(chiefTargetAtom, null);
  const finished = await pointSource(chiefHome);
  open(dest);
  if (finished._tag === "Failure") {
    const current = await read(source);
    if (current._tag === "Failure" || !sameHome(current.value.chief?.profile.scope, { chiefHome }))
      error(m(msg("AxBot moved. Check the original machine for duplicate routines.")));
  }
}
