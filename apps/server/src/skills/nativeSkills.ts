import {
  OrchestratorMcpFailure,
  type NativeSkillName,
  type OrchestrationV2ThreadShell,
  type ServerSettings,
} from "@t3tools/contracts";
import { applyThreadToolOverrides, isSkillDisabled } from "@t3tools/shared/agentTools";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import * as Effect from "effect/Effect";
import { rawAsset } from "../rawAsset.ts";

export function readNativeSkill(
  name: NativeSkillName,
  settings: ServerSettings,
  caller?: Pick<OrchestrationV2ThreadShell, "projectId" | "toolOverrides">,
) {
  const project = resolveProjectSettings(settings, caller?.projectId ?? null).settings;
  const effective = applyThreadToolOverrides(project, caller?.toolOverrides);
  if (isSkillDisabled(effective.disabledSkills, name))
    return Effect.fail(
      new OrchestratorMcpFailure({
        code: "capability_denied",
        message: "This skill is disabled in AXCode. Do not use it.",
      }),
    );
  return Effect.succeed({ instructions: rawAsset(`skills/${name}/SKILL.md`) });
}
