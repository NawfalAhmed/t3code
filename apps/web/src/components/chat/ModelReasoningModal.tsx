import {
  isReasoningSelect,
  replaceDescriptorCurrentValue,
} from "@t3tools/client-runtime/model-traits";
import type {
  ModelSelection,
  ProviderDriverKind,
  ProviderInstanceId,
  ProviderOptionDescriptor,
  ProviderOptionSelection,
  ServerProviderModel,
} from "@t3tools/contracts";
import {
  buildProviderOptionSelectionsFromDescriptors,
  getProviderOptionCurrentValue,
  getProviderOptionDescriptors,
} from "@t3tools/shared/model";
import { memo } from "react";

import type { ProviderInstanceEntry } from "../../providerInstances";
import { getProviderModelCapabilities } from "../../providerModels";
import { ModelReasoningGrid, type ModelReasoningGridSpec } from "./ModelReasoningGrid";
import type { PromptUltrathink } from "./TraitsPicker";

type ProviderOptions = ReadonlyArray<ProviderOptionSelection>;

type FastModeControl =
  | {
      descriptor: Extract<ProviderOptionDescriptor, { type: "boolean" }>;
      enabled: boolean;
      nextValue: boolean;
    }
  | {
      descriptor: Extract<ProviderOptionDescriptor, { type: "select" }>;
      enabled: boolean;
      nextValue: string;
    };

export function getFastModeControl(
  descriptors: ReadonlyArray<ProviderOptionDescriptor>,
): FastModeControl | null {
  const booleanDescriptor = descriptors.find(
    (descriptor) => descriptor.type === "boolean" && descriptor.id === "fastMode",
  );
  if (booleanDescriptor?.type === "boolean") {
    const enabled = booleanDescriptor.currentValue === true;
    return { descriptor: booleanDescriptor, enabled, nextValue: !enabled };
  }

  const serviceTierDescriptor = descriptors.find(
    (descriptor) => descriptor.type === "select" && descriptor.id === "serviceTier",
  );
  if (serviceTierDescriptor?.type !== "select") {
    return null;
  }
  const fastOption = serviceTierDescriptor.options.find(
    (option) =>
      option.id === "priority" ||
      option.id === "fast" ||
      option.label.trim().toLowerCase() === "fast",
  );
  const standardOption =
    serviceTierDescriptor.options.find((option) => option.id === "default") ??
    serviceTierDescriptor.options.find(
      (option) => option.label.trim().toLowerCase() === "standard",
    );
  if (!fastOption || !standardOption) {
    return null;
  }
  const currentValue = getProviderOptionCurrentValue(serviceTierDescriptor);
  const enabled = currentValue === fastOption.id;
  return {
    descriptor: serviceTierDescriptor,
    enabled,
    nextValue: enabled ? standardOption.id : fastOption.id,
  };
}

type ContextWindowControl = {
  descriptor: Extract<ProviderOptionDescriptor, { type: "select" }>;
  enabled: boolean;
  nextValue: string;
};

export function getContextWindowControl(
  descriptors: ReadonlyArray<ProviderOptionDescriptor>,
): ContextWindowControl | null {
  const descriptor = descriptors.find(
    (candidate) => candidate.type === "select" && candidate.id === "contextWindow",
  );
  if (descriptor?.type !== "select") {
    return null;
  }
  const oneMillionOption = descriptor.options.find((option) => option.id === "1m");
  const twoHundredThousandOption = descriptor.options.find((option) => option.id === "200k");
  if (!oneMillionOption || !twoHundredThousandOption) {
    return null;
  }
  const enabled = getProviderOptionCurrentValue(descriptor) === oneMillionOption.id;
  return {
    descriptor,
    enabled,
    nextValue: enabled ? twoHundredThousandOption.id : oneMillionOption.id,
  };
}

export type ModelReasoningModalProps = {
  spec: ModelReasoningGridSpec;
  promptUltrathink?: PromptUltrathink;
  provider: ProviderDriverKind;
  instanceId: ProviderInstanceId;
  models: ReadonlyArray<ServerProviderModel>;
  model: string;
  modelOptions: ProviderOptions | null | undefined;
  providerInstanceEntries?: ReadonlyArray<ProviderInstanceEntry>;
  getTargetModelOptions?: (
    instanceId: ProviderInstanceId,
    model: string,
  ) => ProviderOptions | undefined;
  reportedModelSelection?: ModelSelection | null | undefined;
  getModelDisabledReason?: (model: string, instanceId?: ProviderInstanceId) => string | null;
  onModelOptionsChange: (options: ProviderOptions | undefined) => void;
  onModelChange: (
    model: string,
    options: ProviderOptions | undefined,
    instanceId?: ProviderInstanceId,
  ) => void;
  onSelectionComplete?: () => void;
};

export const ModelReasoningModal = memo(function ModelReasoningModal(
  props: ModelReasoningModalProps,
) {
  const descriptors = getProviderOptionDescriptors({
    caps: getProviderModelCapabilities(props.models, props.model, props.provider),
    selections: props.modelOptions,
  });
  const reasoningDescriptor = descriptors.find(isReasoningSelect);
  if (reasoningDescriptor === undefined) {
    return null;
  }
  const selectedReasoning =
    props.provider === "claudeAgent" && (props.promptUltrathink ?? "none") !== "none"
      ? "ultrathink"
      : getProviderOptionCurrentValue(
          reasoningDescriptor,
          { instanceId: props.instanceId, model: props.model, options: props.modelOptions ?? [] },
          props.reportedModelSelection,
        );
  const fastModeControl = props.provider === "codex" ? getFastModeControl(descriptors) : null;
  const contextWindowControl =
    props.provider === "claudeAgent" ? getContextWindowControl(descriptors) : null;

  return (
    <ModelReasoningGrid
      spec={props.spec}
      selectedInstanceId={props.instanceId}
      selectedModel={props.model}
      selectedReasoning={typeof selectedReasoning === "string" ? selectedReasoning : null}
      fastModeEnabled={fastModeControl?.enabled ?? false}
      showFastMode={fastModeControl !== null}
      contextWindowEnabled={contextWindowControl?.enabled ?? false}
      showContextWindow={contextWindowControl !== null}
      {...(props.getModelDisabledReason
        ? { getModelDisabledReason: props.getModelDisabledReason }
        : {})}
      onFastModeToggle={() => {
        if (!fastModeControl) return;
        props.onModelOptionsChange(
          buildProviderOptionSelectionsFromDescriptors(
            replaceDescriptorCurrentValue(
              descriptors,
              fastModeControl.descriptor.id,
              fastModeControl.nextValue,
            ),
          ),
        );
      }}
      onContextWindowToggle={() => {
        if (!contextWindowControl) return;
        props.onModelOptionsChange(
          buildProviderOptionSelectionsFromDescriptors(
            replaceDescriptorCurrentValue(
              descriptors,
              contextWindowControl.descriptor.id,
              contextWindowControl.nextValue,
            ),
          ),
        );
      }}
      onSelectionChange={(nextModel, reasoning, nextInstanceId) => {
        const targetInstanceId = nextInstanceId ?? props.instanceId;
        const targetEntry =
          targetInstanceId === props.instanceId
            ? null
            : (props.providerInstanceEntries?.find(
                (entry) => entry.instanceId === targetInstanceId,
              ) ?? null);
        if (targetInstanceId !== props.instanceId && !targetEntry) {
          return;
        }
        const targetProvider = targetEntry?.driverKind ?? props.provider;
        const targetModels = targetEntry?.models ?? props.models;
        const targetBaseOptions =
          targetInstanceId === props.instanceId
            ? props.modelOptions
            : props.getTargetModelOptions?.(targetInstanceId, nextModel);
        const nextDescriptors = getProviderOptionDescriptors({
          caps: getProviderModelCapabilities(targetModels, nextModel, targetProvider),
          selections: targetBaseOptions,
        });
        const nextReasoningDescriptor = nextDescriptors.find(isReasoningSelect);
        if (
          nextReasoningDescriptor === undefined ||
          !nextReasoningDescriptor.options.some((option) => option.id === reasoning)
        ) {
          return;
        }
        props.onModelChange(
          nextModel,
          buildProviderOptionSelectionsFromDescriptors(
            replaceDescriptorCurrentValue(nextDescriptors, nextReasoningDescriptor.id, reasoning),
          ),
          targetInstanceId,
        );
        props.onSelectionComplete?.();
      }}
    />
  );
});
