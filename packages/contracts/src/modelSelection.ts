import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SchemaTransformation from "effect/SchemaTransformation";

import { TrimmedNonEmptyString } from "./baseSchemas.ts";
import { ProviderOptionSelections } from "./model.ts";
import { ProviderInstanceId } from "./providerInstance.ts";

const AgentModel = Schema.Struct({
  instanceId: ProviderInstanceId,
  model: TrimmedNonEmptyString,
  options: Schema.optionalKey(ProviderOptionSelections),
});

export const MAX_AGENT_MODELS = 8;
const AgentChain = Schema.Array(AgentModel).check(
  Schema.isMaxLength(MAX_AGENT_MODELS),
  Schema.makeFilter(
    (models) =>
      models.every(
        (model, i) =>
          models.findIndex(
            (other) => other.instanceId === model.instanceId && other.model === model.model,
          ) === i,
      ) || "A model can appear only once per role.",
  ),
);
export const AgentOrchestration = Schema.Struct({
  orchestrator: AgentChain,
  executor: AgentChain,
});
export type AgentOrchestration = typeof AgentOrchestration.Type;

export const ActiveAgentOrchestration = Schema.Struct({
  ...AgentOrchestration.fields,
  // The chat keeps the actual chains even if the source profile is edited or deleted.
  profileId: Schema.optionalKey(TrimmedNonEmptyString),
}).check(
  Schema.makeFilter(
    (roles) =>
      (roles.orchestrator.length > 0 && roles.executor.length > 0) ||
      "Choose an orchestrator and an executor.",
  ),
);

const ModelSelectionWire = Schema.Struct({
  ...AgentModel.fields,
  orchestration: Schema.optionalKey(Schema.toType(ActiveAgentOrchestration)),
});

const ModelSelectionSource = Schema.Struct({
  provider: Schema.optional(Schema.Unknown),
  instanceId: Schema.optional(Schema.Unknown),
  model: Schema.Unknown,
  // Keep decoding array or object forms; advertised MCP JSON Schema uses the object map.
  options: Schema.optional(Schema.NullOr(ProviderOptionSelections)),
  orchestration: Schema.optionalKey(ActiveAgentOrchestration),
});

export const ModelSelection = ModelSelectionSource.pipe(
  Schema.decodeTo(
    ModelSelectionWire,
    SchemaTransformation.transformEffect({
      decode: (raw) => {
        const instanceIdSource =
          raw.instanceId !== undefined
            ? raw.instanceId
            : typeof raw.provider === "string"
              ? raw.provider
              : undefined;
        const base: Record<string, unknown> = {
          instanceId: instanceIdSource,
          model: raw.model,
        };
        if (raw.options !== undefined && raw.options !== null) base.options = raw.options;
        if (raw.orchestration) base.orchestration = raw.orchestration;
        return Effect.succeed(base as typeof ModelSelectionWire.Encoded);
      },
      encode: (value) => {
        const base: Record<string, unknown> = {
          instanceId: value.instanceId,
          model: value.model,
        };
        if (value.options !== undefined) base.options = value.options;
        if (value.orchestration) base.orchestration = value.orchestration;
        return Effect.succeed(base as typeof ModelSelectionSource.Type);
      },
    }),
  ),
);
export type ModelSelection = typeof ModelSelection.Type;
