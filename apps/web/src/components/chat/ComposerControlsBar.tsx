import type { ChatComposerProps } from "./ChatComposer";
import type { PromptUltrathink } from "./TraitsPicker";
import type { ProviderInstanceEntry } from "../../providerInstances";
import { type AppModelOption } from "../../modelSelection";
import { useGT, useMessages } from "gt-react";
import { CircleAlertIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { CompactComposerControlsMenu } from "./CompactComposerControlsMenu";
import { ComposerControl } from "./ComposerControl";
import {
  ComposerFooterModeControls,
  ComposerModelPicker,
  ComposerPermissionsSection,
  type RuntimeModeOption,
} from "./ComposerFooterControls";
import {
  type EnvironmentId,
  type ModelSelection,
  type ProviderOptionSelection,
  type ProviderDriverKind,
  type ProviderInstanceId,
  type RuntimeMode,
  type ServerProvider,
} from "@t3tools/contracts";
import type { EffortDisplay } from "@t3tools/contracts/settings";
import { cn } from "~/lib/utils";
import { resolveComposerTraitsInput } from "./composerProviderState";
import { useApplyThreadModelPick } from "./useApplyThreadModelPick";
import { useStableCallback } from "../../hooks/useStableCallback";
import { TraitsMenuContent } from "./TraitsPicker";
import {
  ComposerEffortColumn,
  ComposerPickerFooter,
  describeComposerEffort,
} from "./ComposerModelEffort";
import type { useComposerProviderModel } from "./useComposerProviderModel";
import { resolveComposerControlsOwnership } from "./composerControlsOwnership";
import {
  ModelReasoningPicker,
  modelReasoningMoreHiddenDescriptorIds,
  shouldShowModelReasoningMoreOption,
} from "./ModelReasoningPicker";
import { buildModelReasoningGridSpec, buildNeonClaudeGridSpec } from "./ModelReasoningGrid";
import { ModelReasoningModal } from "./ModelReasoningModal";
import { resolveModelPickerSelectedModel } from "./ModelPickerContent";
import type { ProviderModelPicker } from "./ProviderModelPicker";
import { useComposerDraftStore } from "../../composerDraftStore";

/**
 * The composer footer controls: the model picker (which also holds effort, speed and
 * permissions), mode controls and the overflow menu for blocks that do not fit. Rendered in the
 * expanded footer or the resting controls host.
 */
// Model and effort share one trigger; it stays filled while its popup is open.
const MODEL_TRIGGER_STATES = "data-popup-open:bg-accent data-popup-open:text-foreground";

export function ComposerControlsBar(props: {
  environmentId: EnvironmentId;
  workspaceCwd: string | null;
  routeKind: ChatComposerProps["routeKind"];
  routeThreadRef: ChatComposerProps["routeThreadRef"];
  draftId: ChatComposerProps["draftId"];
  selectedProvider: ProviderDriverKind;
  selectedInstanceId: ProviderInstanceId;
  selectedModel: string;
  selectedProviderModels: ServerProvider["models"];
  composerModelOptions: ReturnType<typeof useComposerProviderModel>["composerModelOptions"];
  reportedModelSelection: ChatComposerProps["reportedModelSelection"];
  promptUltrathink: PromptUltrathink;
  onPromptEdit: (edit: (prompt: string) => string) => void;
  onModelReasoningOptionsChange: (
    options: ReadonlyArray<ProviderOptionSelection> | undefined,
  ) => void;
  providerToggleEnabled: boolean;
  neonClaudeGridEnabled: boolean;
  providerToggle: ComponentProps<typeof ProviderModelPicker>["providerToggle"] | null;
  effortDisplay: EffortDisplay;
  permissionsShownInStrip: boolean;
  compatibleRuntimeMode: RuntimeMode;
  defaultRuntimeMode: RuntimeMode | undefined;
  compatibleRuntimeModeOptions: ReadonlyArray<RuntimeModeOption>;
  handleRuntimeModeChange: (mode: RuntimeMode) => void;
  composerControlsCollapsed: boolean;
  composerControlsHidden: boolean;
  restingHiddenBlockCount: number;
  iconOnlyBlockCount: number;
  showProviderUnavailable: boolean;
  providerSetupInstanceId: ProviderInstanceId | undefined;
  onOpenProviderSetup: ChatComposerProps["onOpenProviderSetup"];
  onAddProvider: (() => void) | undefined;
  providerCatalogPending: boolean;
  isSendBusy: boolean;
  multipleModelsEnabled: boolean;
  multipleModelSelections: ChatComposerProps["multipleModelSelections"];
  onMultipleModelSelectionsChange: ChatComposerProps["onMultipleModelSelectionsChange"];
  selectedModelSelection: ModelSelection;
  onProviderModelSelect: ChatComposerProps["onProviderModelSelect"];
  activeThreadModelSelection: ChatComposerProps["activeThreadModelSelection"];
  selectedModelForPickerWithCustomFallback: string;
  lockedProvider: ChatComposerProps["lockedProvider"];
  lockedContinuationGroupKey: string | null;
  providerInstanceEntries: ReadonlyArray<ProviderInstanceEntry>;
  keybindings: ChatComposerProps["keybindings"];
  modelOptionsByInstance: ReadonlyMap<ProviderInstanceId, ReadonlyArray<AppModelOption>>;
  terminalOpen: boolean;
  modelPickerOpen: boolean;
  onModelPickerOpenChange: (open: boolean) => void;
  modelPickerIconClassName: string | undefined;
  getModelDisabledReason: ChatComposerProps["getModelDisabledReason"];
}) {
  const {
    environmentId,
    routeKind,
    routeThreadRef,
    draftId,
    selectedProvider,
    selectedInstanceId,
    selectedModel,
    selectedProviderModels,
    composerModelOptions,
    reportedModelSelection,
    promptUltrathink,
    onPromptEdit,
    onModelReasoningOptionsChange,
    providerToggleEnabled,
    neonClaudeGridEnabled,
    providerToggle,
    compatibleRuntimeMode,
    compatibleRuntimeModeOptions,
    handleRuntimeModeChange,
    composerControlsCollapsed,
    composerControlsHidden,
    restingHiddenBlockCount: measuredHiddenBlockCount,
    iconOnlyBlockCount,
    showProviderUnavailable,
    providerSetupInstanceId,
    onOpenProviderSetup,
    onAddProvider,
    providerCatalogPending,
    isSendBusy,
    multipleModelsEnabled,
    multipleModelSelections,
    onMultipleModelSelectionsChange,
    selectedModelSelection,
    onProviderModelSelect,
    activeThreadModelSelection,
    selectedModelForPickerWithCustomFallback,
    lockedProvider,
    lockedContinuationGroupKey,
    providerInstanceEntries,
    keybindings,
    modelOptionsByInstance,
    terminalOpen,
    modelPickerOpen,
    onModelPickerOpenChange,
    modelPickerIconClassName,
    getModelDisabledReason,
  } = props;
  const accessMatchesDefault = compatibleRuntimeMode === props.defaultRuntimeMode;
  const {
    accessDisplay,
    showModeBlock,
    hiddenBlockCount: restingHiddenBlockCount,
    hiddenBlockIds: hiddenRestingBlockIds,
    overflowShowsPermissions,
    pickerOwnsModeShortcut,
  } = resolveComposerControlsOwnership({
    matchesDefault: accessMatchesDefault,
    permissionsShownInStrip: props.permissionsShownInStrip,
    collapsed: composerControlsCollapsed,
    measuredHiddenBlockCount,
  });
  const controlSize = composerControlsCollapsed ? "xs" : "sm";
  const gt = useGT();
  const m = useMessages();
  const applyThreadModelPick = useApplyThreadModelPick();
  const applyRouteThreadModelPick = useStableCallback(() => applyThreadModelPick(routeThreadRef));
  const traitsInput = resolveComposerTraitsInput({
    provider: selectedProvider,
    instanceId: selectedInstanceId,
    ...(routeKind === "server"
      ? { threadRef: routeThreadRef, onDraftModelOptionsChange: applyRouteThreadModelPick }
      : {}),
    ...(routeKind === "draft" && draftId ? { draftId } : {}),
    model: selectedModel,
    models: selectedProviderModels,
    modelOptions: composerModelOptions?.[selectedInstanceId],
    reportedModelSelection,
    promptUltrathink,
    onPromptEdit,
  });
  const effort = describeComposerEffort(traitsInput, props.effortDisplay, controlSize, m);
  const resolvedSelectedModel =
    resolveModelPickerSelectedModel({
      driverKind: selectedProvider,
      model: selectedModel,
      options: selectedProviderModels,
    })?.slug ?? selectedModel;
  const neonClaudeGridSpec =
    neonClaudeGridEnabled && multipleModelSelections === null && !providerCatalogPending
      ? buildNeonClaudeGridSpec({
          selectedProvider,
          selectedInstanceId,
          selectedModel: resolvedSelectedModel,
          providerInstanceEntries,
          composerModelOptions,
          lockedProvider,
          resolve: m,
        })
      : null;
  const effectiveProviderToggle = neonClaudeGridSpec ? null : providerToggle;
  // Codex and Claude pick model and reasoning from a grid beside the provider toggle; the full
  // picker (meta-click on the toggle) keeps its effort column for every other model.
  const modelReasoningSpec =
    neonClaudeGridSpec === null && providerToggleEnabled && multipleModelSelections === null
      ? buildModelReasoningGridSpec({
          provider: selectedProvider,
          models: selectedProviderModels,
          model: selectedModel,
          modelOptions: composerModelOptions?.[selectedInstanceId],
          resolve: m,
        })
      : null;
  const modelReasoningPicker = modelReasoningSpec ? (
    <ModelReasoningPicker
      size={controlSize}
      hidden={composerControlsHidden}
      effortDisplay={props.effortDisplay}
      permissionsOwnsShortcut={pickerOwnsModeShortcut}
      spec={modelReasoningSpec}
      promptUltrathink={promptUltrathink}
      traitsMenuContent={
        traitsInput ? (
          <TraitsMenuContent
            {...traitsInput}
            hiddenDescriptorIds={modelReasoningMoreHiddenDescriptorIds(selectedProvider)}
            optionFilter={shouldShowModelReasoningMoreOption}
          />
        ) : null
      }
      provider={selectedProvider}
      instanceId={selectedInstanceId}
      models={selectedProviderModels}
      model={selectedModel}
      modelOptions={composerModelOptions?.[selectedInstanceId]}
      reportedModelSelection={reportedModelSelection}
      {...(!props.permissionsShownInStrip
        ? {
            permissions: {
              runtimeMode: compatibleRuntimeMode,
              runtimeModeOptions: compatibleRuntimeModeOptions,
              onRuntimeModeChange: handleRuntimeModeChange,
            },
          }
        : {})}
      getModelDisabledReason={(nextModel) =>
        selectedProvider === "claudeAgent" && promptUltrathink === "body"
          ? gt`Reasoning is controlled by ultrathink in the prompt`
          : getModelDisabledReason(selectedInstanceId, nextModel)
      }
      onModelOptionsChange={onModelReasoningOptionsChange}
      onModelChange={(nextModel, nextOptions) => {
        if (selectedProvider === "claudeAgent" && promptUltrathink !== "none") {
          onPromptEdit((prompt) => prompt.replace(/^Ultrathink:\s*/i, ""));
        }
        onProviderModelSelect(selectedInstanceId, nextModel, { modelOptions: nextOptions });
      }}
    />
  ) : null;
  const restingBlockDefs = showModeBlock
    ? [
        {
          id: "mode",
          content: (
            <ComposerFooterModeControls
              runtimeMode={compatibleRuntimeMode}
              runtimeModeOptions={compatibleRuntimeModeOptions}
              size={controlSize}
              hidden={composerControlsHidden || restingHiddenBlockCount > 0}
              accessDisplay={accessDisplay}
              emphasized={!accessMatchesDefault}
              onRuntimeModeChange={handleRuntimeModeChange}
            />
          ),
        },
      ]
    : [];
  // Its own element, so typing (which rebuilds the controls around it) leaves it cached.
  const composerModelPicker = (
    <ComposerModelPicker
      environmentId={environmentId}
      workspaceCwd={props.workspaceCwd}
      compact={false}
      isComposerOwned
      // The trigger grows away from this edge when its model or effort label changes.
      popupAlign={composerControlsCollapsed ? "start" : "end"}
      disabled={providerCatalogPending || isSendBusy}
      {...(effectiveProviderToggle ? { providerToggle: effectiveProviderToggle } : {})}
      {...(neonClaudeGridSpec
        ? {
            quickPicker: (
              <>
                <ModelReasoningModal
                  spec={neonClaudeGridSpec}
                  {...(promptUltrathink ? { promptUltrathink } : {})}
                  provider={selectedProvider}
                  instanceId={selectedInstanceId}
                  models={selectedProviderModels}
                  model={resolvedSelectedModel}
                  modelOptions={composerModelOptions?.[selectedInstanceId]}
                  providerInstanceEntries={providerInstanceEntries}
                  getTargetModelOptions={(targetInstanceId, nextModel) =>
                    composerModelOptions?.[targetInstanceId] ??
                    useComposerDraftStore.getState().stickyOptionsByModelByProvider[
                      targetInstanceId
                    ]?.[nextModel]
                  }
                  reportedModelSelection={reportedModelSelection}
                  getModelDisabledReason={(nextModel, nextInstanceId) => {
                    const targetInstanceId = nextInstanceId ?? selectedInstanceId;
                    const targetEntry = providerInstanceEntries.find(
                      (entry) => entry.instanceId === targetInstanceId,
                    );
                    if (
                      targetEntry?.driverKind === "claudeAgent" &&
                      selectedProvider === "claudeAgent" &&
                      promptUltrathink === "body"
                    ) {
                      return gt`Reasoning is controlled by ultrathink in the prompt`;
                    }
                    return getModelDisabledReason(targetInstanceId, nextModel);
                  }}
                  onModelOptionsChange={onModelReasoningOptionsChange}
                  onModelChange={(nextModel, nextOptions, nextInstanceId) => {
                    const targetInstanceId = nextInstanceId ?? selectedInstanceId;
                    if (
                      selectedProvider === "claudeAgent" &&
                      targetInstanceId === selectedInstanceId &&
                      promptUltrathink !== "none"
                    ) {
                      onPromptEdit((prompt) => prompt.replace(/^Ultrathink:\s*/i, ""));
                    }
                    onProviderModelSelect(targetInstanceId, nextModel, {
                      modelOptions: nextOptions,
                    });
                  }}
                  onSelectionComplete={() => onModelPickerOpenChange(false)}
                />
                {!props.permissionsShownInStrip ? (
                  <div className="border-t border-border/70 p-1">
                    <ComposerPermissionsSection
                      runtimeMode={compatibleRuntimeMode}
                      runtimeModeOptions={compatibleRuntimeModeOptions}
                      onRuntimeModeChange={handleRuntimeModeChange}
                      inPopover
                      onSelectionComplete={() => onModelPickerOpenChange(false)}
                    />
                  </div>
                ) : null}
              </>
            ),
          }
        : {})}
      multipleModelsEnabled={multipleModelsEnabled}
      multipleModelSelections={multipleModelSelections}
      onMultipleModelSelectionsChange={onMultipleModelSelectionsChange}
      selectedModelSelection={selectedModelSelection}
      onProviderModelSelect={onProviderModelSelect}
      activeInstanceId={
        providerCatalogPending
          ? (activeThreadModelSelection?.instanceId ?? selectedInstanceId)
          : selectedInstanceId
      }
      model={
        providerCatalogPending
          ? (activeThreadModelSelection?.model ?? selectedModelForPickerWithCustomFallback)
          : selectedModelForPickerWithCustomFallback
      }
      lockedProvider={lockedProvider}
      lockedContinuationGroupKey={lockedContinuationGroupKey}
      instanceEntries={providerInstanceEntries}
      keybindings={keybindings}
      modelOptionsByInstance={modelOptionsByInstance}
      size={controlSize}
      triggerClassName={
        effectiveProviderToggle
          ? cn("shrink-0 justify-center", composerControlsCollapsed ? "px-1" : "px-1.5")
          : cn(
              "group/model-trigger",
              MODEL_TRIGGER_STATES,
              composerControlsCollapsed ? "min-w-13 shrink text-xs!" : "min-w-13",
            )
      }
      // The grid names and owns effort when it shows, so the picker trigger stays a model label.
      {...(modelReasoningPicker
        ? {}
        : {
            triggerSuffix: effort.suffix,
            triggerDetail: effort.detail,
            triggerShortcuts: pickerOwnsModeShortcut
              ? "composer.effort composer.mode"
              : "composer.effort",
          })}
      effortColumn={<ComposerEffortColumn traits={traitsInput} />}
      footer={
        <ComposerPickerFooter
          traits={traitsInput}
          permissions={{
            runtimeMode: compatibleRuntimeMode,
            runtimeModeOptions: compatibleRuntimeModeOptions,
            onRuntimeModeChange: handleRuntimeModeChange,
          }}
        />
      }
      terminalOpen={terminalOpen}
      open={modelPickerOpen}
      instanceIndicatorBackground={
        composerControlsCollapsed
          ? "color-mix(in srgb, var(--chat-composer-glass-surface) var(--glass-opacity), transparent)"
          : "var(--contrast-input)"
      }
      {...(modelPickerIconClassName
        ? { activeProviderIconClassName: modelPickerIconClassName }
        : {})}
      onOpenChange={onModelPickerOpenChange}
      getModelDisabledReason={getModelDisabledReason}
      onOpenProviderSetup={onOpenProviderSetup}
      {...(onAddProvider ? { onAddProvider } : {})}
    />
  );
  return showProviderUnavailable ? (
    <ComposerControl
      type="button"
      disabled={!providerSetupInstanceId}
      onClick={() => {
        if (providerSetupInstanceId) {
          onOpenProviderSetup(providerSetupInstanceId);
        }
      }}
      data-chat-provider-unavailable="true"
      className="shrink-0"
    >
      <CircleAlertIcon className="size-4" />
      {providerSetupInstanceId ? gt`Open provider settings` : gt`No provider available`}
    </ComposerControl>
  ) : (
    <>
      {composerModelPicker}
      {modelReasoningPicker}

      <>
        {restingBlockDefs.map((def, index) => {
          const hidden = index >= restingBlockDefs.length - restingHiddenBlockCount;
          return (
            <div
              key={def.id}
              data-resting-block={def.id}
              data-composer-block-icon-only={
                index >= restingBlockDefs.length - iconOnlyBlockCount ? "true" : "false"
              }
              aria-hidden={hidden || undefined}
              inert={hidden || undefined}
              className={cn(
                "flex w-max min-w-max shrink-0 items-center gap-1",
                hidden && "pointer-events-none invisible absolute",
                index >= restingBlockDefs.length - iconOnlyBlockCount &&
                  "[&_[data-composer-control-label]]:pointer-events-none [&_[data-composer-control-label]]:invisible [&_[data-composer-control-label]]:absolute [&_[data-composer-control-label]]:w-max [&_[data-composer-control-label]]:max-w-none [&_[data-composer-control-compact-icon]]:[visibility:inherit] [&_[data-composer-control-compact-icon]]:relative",
              )}
            >
              {def.content}
            </div>
          );
        })}
        <div
          data-resting-controls-overflow
          aria-hidden={hiddenRestingBlockIds.length === 0 || undefined}
          inert={hiddenRestingBlockIds.length === 0 || undefined}
          className={cn(
            "min-w-0 shrink-0",
            hiddenRestingBlockIds.length === 0 && "pointer-events-none invisible absolute",
          )}
        >
          <CompactComposerControlsMenu
            runtimeMode={compatibleRuntimeMode}
            runtimeModeOptions={compatibleRuntimeModeOptions}
            size={controlSize}
            hidden={composerControlsHidden || hiddenRestingBlockIds.length === 0}
            // Permissions join the overflow only when their normal home is in it.
            showPermissions={overflowShowsPermissions}
            onRuntimeModeChange={handleRuntimeModeChange}
          />
        </div>
      </>
    </>
  );
}
