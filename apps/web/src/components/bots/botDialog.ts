import { Atom } from "effect/reactivity";
import { appAtomRegistry } from "../../rpc/atomRegistry";

export const botDialogTarget = Atom.make<string | null>(null).pipe(Atom.withLabel("bot:project"));

export function openBotDialog() {
  appAtomRegistry.set(botDialogTarget, "");
}
