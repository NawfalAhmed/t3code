import { isReasoningSelect } from "@t3tools/client-runtime/model-traits";
import {
  ProviderInstanceId,
  type ProviderDriverKind,
  type ProviderOptionSelection,
  type ServerProviderModel,
} from "@t3tools/contracts";
import { getProviderOptionDescriptors } from "@t3tools/shared/model";
import { mSource, msg, T, useGT, type Msg } from "gt-react";
import { ZapIcon } from "lucide-react";
import { memo, type PointerEvent as ReactPointerEvent, useRef, useState } from "react";

import type { MessageResolver } from "../../i18n/messages";
import {
  getModelPickerVariant,
  isNeonClaudeGridModel,
  NEON_CLAUDE_GRID_MODELS,
  type ModelVariant,
} from "./modelPickerVariants";
import { cn } from "~/lib/utils";
import { isProviderInstancePickerReady, type ProviderInstanceEntry } from "../../providerInstances";
import { getProviderModelCapabilities } from "../../providerModels";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { moveEffortFocus } from "./composerEventScope";
import { ProviderInstanceIcon } from "./ProviderInstanceIcon";

type ProviderOptions = ReadonlyArray<ProviderOptionSelection>;

type ReasoningOption = {
  id: string;
  label: string;
};

type ModelReasoningPoint = {
  instanceId?: ProviderInstanceId;
  model: string;
  reasoning: string;
  x: number;
  y: number;
};

type ModelReasoningSelection = Pick<ModelReasoningPoint, "instanceId" | "model" | "reasoning">;

export function findNearestModelReasoningPoint(
  points: ReadonlyArray<ModelReasoningPoint>,
  x: number,
  y: number,
): ModelReasoningSelection | null {
  let nearest: ModelReasoningPoint | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const point of points) {
    const distance = (point.x - x) ** 2 + (point.y - y) ** 2;
    if (distance < nearestDistance) {
      nearest = point;
      nearestDistance = distance;
    }
  }
  if (!nearest) return null;
  return nearest.instanceId !== undefined
    ? { instanceId: nearest.instanceId, model: nearest.model, reasoning: nearest.reasoning }
    : { model: nearest.model, reasoning: nearest.reasoning };
}

export type ModelReasoningRow = {
  model: string;
  label: string;
  variant: ModelVariant;
  reasoningOptions: ReadonlyArray<ReasoningOption>;
  provider?: ProviderDriverKind;
  instanceId?: ProviderInstanceId;
};

export type ModelReasoningGridSpec = {
  columns: ReadonlyArray<ReasoningOption>;
  rows: ReadonlyArray<ModelReasoningRow>;
};

// Only the label marks a capped Claude level; see ClaudeModelCatalog.ts.
const CAPPED_EFFORT_LABEL_MARKER = "(capped to ";

const VISIBLE_REASONING_OPTIONS: ReadonlyArray<{ id: string; label: string | Msg }> = [
  { id: "low", label: msg({ context: "reasoning level" })`Low` },
  { id: "medium", label: msg({ context: "reasoning level" })`Medium` },
  { id: "high", label: msg({ context: "reasoning level" })`High` },
  { id: "xhigh", label: msg({ context: "reasoning level" })`XHigh` },
];

const MODEL_VARIANT_STYLES: Record<ModelVariant, { row: string; fill: string }> = {
  Astra: {
    row: "bg-[#46376B]/60",
    fill: "bg-[#765EB8]",
  },
  Opus: {
    row: "bg-[#5C3504]/60",
    fill: "bg-[#C98C46]",
  },
  Sonnet: {
    row: "bg-[#632F1E]/60",
    fill: "bg-[#CF7B5B]",
  },
  Fable: {
    row: "bg-[#4B3F00]/60",
    fill: "bg-[#BBA047]",
  },
  Sol: {
    row: "bg-[#1B4939]/60",
    fill: "bg-[#2D8565]",
  },
  Terra: {
    row: "bg-[#1E4A4E]/60",
    fill: "bg-[#33868C]",
  },
  Luna: {
    row: "bg-[#204A63]/60",
    fill: "bg-[#3987B2]",
  },
  Haiku: {
    row: "bg-[#5A2525]/60",
    fill: "bg-[#A84242]",
  },
  // Matched to the blue legs of the Antigravity logo (#3589F8).
  Neon: {
    row: "bg-[#173763]/60",
    fill: "bg-[#3589F8]",
  },
};

/** Build the model/reasoning matrix from the selected provider catalog. */
export function buildModelReasoningGridSpec(input: {
  provider: ProviderDriverKind;
  models: ReadonlyArray<ServerProviderModel>;
  model: string;
  modelOptions: ProviderOptions | null | undefined;
  resolve?: MessageResolver;
}): ModelReasoningGridSpec | null {
  const activeVariant = getModelPickerVariant(input.model, input.provider);
  if (!activeVariant) {
    return null;
  }

  const resolve = input.resolve ?? mSource;
  const visibleOptions = VISIBLE_REASONING_OPTIONS.map(({ id, label }) => ({
    id,
    label: resolve(label),
  }));

  const rows = input.models
    .filter((candidate) => !candidate.isCustom)
    .flatMap((candidate) => {
      const candidateVariant = getModelPickerVariant(
        candidate.slug,
        input.provider,
        candidate.isCustom,
      );
      if (!candidateVariant || candidateVariant.family !== activeVariant.family) {
        return [];
      }
      const descriptors = getProviderOptionDescriptors({
        caps: getProviderModelCapabilities(input.models, candidate.slug, input.provider),
        selections: input.modelOptions,
      });
      const reasoningDescriptor = descriptors.find(
        (descriptor): descriptor is Extract<(typeof descriptors)[number], { type: "select" }> =>
          descriptor.type === "select" &&
          descriptor.id === (input.provider === "claudeAgent" ? "effort" : "reasoningEffort"),
      );
      if (!reasoningDescriptor) {
        return [];
      }
      return [
        {
          model: candidate.slug,
          label: candidateVariant.label,
          priority: candidateVariant.priority,
          variant: candidateVariant.variant,
          reasoningOptions: reasoningDescriptor.options
            .filter((option) => visibleOptions.some((visible) => visible.id === option.id))
            .map(({ id, label }) => ({ id, label })),
        },
      ];
    })
    .sort((left, right) => left.priority - right.priority);

  if (rows.length === 0) {
    return null;
  }

  return { columns: visibleOptions, rows };
}

/**
 * Build the cross-provider Neon / Opus 5.5 / Sonnet 5.5 matrix when any of those
 * three models is active (Neon on Antigravity, Opus and Sonnet on Claude Code).
 */
export function buildNeonClaudeGridSpec(input: {
  selectedProvider: ProviderDriverKind;
  selectedInstanceId: ProviderInstanceId;
  selectedModel: string;
  providerInstanceEntries: ReadonlyArray<ProviderInstanceEntry>;
  composerModelOptions?: Partial<Record<ProviderInstanceId, ProviderOptions>> | null | undefined;
  lockedProvider?: ProviderDriverKind | null | undefined;
  resolve?: MessageResolver;
}): ModelReasoningGridSpec | null {
  const selectedEntry = input.providerInstanceEntries.find(
    (entry) => entry.instanceId === input.selectedInstanceId,
  );
  const activeModelEntry = selectedEntry?.models.find(
    (candidate) => candidate.slug === input.selectedModel,
  );
  if (
    !isNeonClaudeGridModel(
      input.selectedModel,
      input.selectedProvider,
      activeModelEntry?.isCustom ?? false,
    )
  ) {
    return null;
  }

  const resolve = input.resolve ?? mSource;
  const visibleOptions = VISIBLE_REASONING_OPTIONS.map(({ id, label }) => ({
    id,
    label: resolve(label),
  }));

  const entryForDriver = (driverKind: "antigravity" | "claudeAgent") => {
    if (input.lockedProvider && input.lockedProvider !== driverKind) return null;
    if (selectedEntry?.driverKind === driverKind) return selectedEntry;
    return (
      input.providerInstanceEntries.find(
        (candidate) =>
          candidate.driverKind === driverKind && isProviderInstancePickerReady(candidate),
      ) ?? null
    );
  };

  const rows: ModelReasoningRow[] = [];
  for (const target of NEON_CLAUDE_GRID_MODELS) {
    const instanceEntry = entryForDriver(target.driverKind);
    if (!instanceEntry) continue;
    const candidate = instanceEntry.models.find(
      (model) => !model.isCustom && model.slug.toLowerCase() === target.slug,
    );
    if (!candidate) continue;
    const descriptors = getProviderOptionDescriptors({
      caps: getProviderModelCapabilities(
        instanceEntry.models,
        candidate.slug,
        instanceEntry.driverKind,
      ),
      selections: input.composerModelOptions?.[instanceEntry.instanceId],
    });
    const reasoningDescriptor = descriptors.find(isReasoningSelect);
    if (!reasoningDescriptor) continue;
    rows.push({
      model: candidate.slug,
      label: target.label,
      variant: target.variant,
      provider: instanceEntry.driverKind,
      instanceId: instanceEntry.instanceId,
      reasoningOptions: reasoningDescriptor.options
        .filter((option) => visibleOptions.some((visible) => visible.id === option.id))
        .map(({ id, label }) => ({ id, label })),
    });
  }

  if (
    rows.length === 0 ||
    !rows.some(
      (row) => row.model === input.selectedModel && row.instanceId === input.selectedInstanceId,
    )
  ) {
    return null;
  }

  return { columns: visibleOptions, rows };
}

export const ModelReasoningGrid = memo(function ModelReasoningGrid(props: {
  spec: ModelReasoningGridSpec;
  selectedInstanceId?: ProviderInstanceId;
  selectedModel: string;
  selectedReasoning: string | null;
  fastModeEnabled: boolean;
  showFastMode: boolean;
  contextWindowEnabled: boolean;
  showContextWindow: boolean;
  getModelDisabledReason?: (model: string, instanceId?: ProviderInstanceId) => string | null;
  onFastModeToggle: () => void;
  onContextWindowToggle: () => void;
  onSelectionChange: (model: string, reasoning: string, instanceId?: ProviderInstanceId) => void;
}) {
  const gt = useGT();
  const gridRef = useRef<HTMLDivElement>(null);
  const dragPointsRef = useRef<ReadonlyArray<ModelReasoningPoint>>([]);
  const dragPointerIdRef = useRef<number | null>(null);
  const dragSelectionRef = useRef<ModelReasoningSelection | null>(null);
  const [dragSelection, setDragSelection] = useState<ModelReasoningSelection | null>(null);
  const selectedInstanceId = dragSelection?.instanceId ?? props.selectedInstanceId;
  const selectedModel = dragSelection?.model ?? props.selectedModel;
  const selectedReasoning = dragSelection?.reasoning ?? props.selectedReasoning;
  const hasRowProviders = props.spec.rows.some((row) => row.provider !== undefined);
  const providerGroupStarts = new Map<
    number,
    { provider: ProviderDriverKind; label: string; span: number }
  >();
  if (hasRowProviders) {
    let index = 0;
    while (index < props.spec.rows.length) {
      const row = props.spec.rows[index];
      if (!row?.provider) {
        index += 1;
        continue;
      }
      let end = index + 1;
      while (
        end < props.spec.rows.length &&
        props.spec.rows[end]?.provider === row.provider &&
        props.spec.rows[end]?.instanceId === row.instanceId
      ) {
        end += 1;
      }
      providerGroupStarts.set(index, {
        provider: row.provider,
        label: row.label,
        span: end - index,
      });
      index = end;
    }
  }
  const reasoningColumnTemplate = props.spec.columns
    .map((column) => (column.id === "medium" ? "3.5rem" : "2.75rem"))
    .join(" ");

  const updateDragSelection = (nextSelection: ModelReasoningSelection | null) => {
    dragSelectionRef.current = nextSelection;
    setDragSelection((current) =>
      current?.instanceId === nextSelection?.instanceId &&
      current?.model === nextSelection?.model &&
      current?.reasoning === nextSelection?.reasoning
        ? current
        : nextSelection,
    );
  };

  const readDragPoints = (): ReadonlyArray<ModelReasoningPoint> =>
    [
      ...(gridRef.current?.querySelectorAll<HTMLButtonElement>("[data-model][data-reasoning]") ??
        []),
    ]
      .filter((cell) => !cell.disabled)
      .map((cell) => {
        const bounds = cell.getBoundingClientRect();
        const rawInstanceId = cell.dataset.instanceId;
        return {
          ...(rawInstanceId ? { instanceId: ProviderInstanceId.make(rawInstanceId) } : {}),
          model: cell.dataset.model ?? "",
          reasoning: cell.dataset.reasoning ?? "",
          x: bounds.left + bounds.width / 2,
          y: bounds.top + bounds.height / 2,
        };
      })
      .filter((point) => point.model.length > 0 && point.reasoning.length > 0);

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>,
    fallbackSelection: ModelReasoningSelection,
  ) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragPointerIdRef.current = event.pointerId;
    dragPointsRef.current = readDragPoints();
    updateDragSelection(
      findNearestModelReasoningPoint(dragPointsRef.current, event.clientX, event.clientY) ??
        fallbackSelection,
    );
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragPointerIdRef.current !== event.pointerId) return;
    event.preventDefault();
    const nearest = findNearestModelReasoningPoint(
      dragPointsRef.current,
      event.clientX,
      event.clientY,
    );
    if (nearest) {
      updateDragSelection(nearest);
    }
  };

  const clearDrag = () => {
    dragPointerIdRef.current = null;
    dragPointsRef.current = [];
    updateDragSelection(null);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragPointerIdRef.current !== event.pointerId) return;
    event.preventDefault();
    const nearest =
      findNearestModelReasoningPoint(dragPointsRef.current, event.clientX, event.clientY) ??
      dragSelectionRef.current;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    clearDrag();
    if (nearest) {
      props.onSelectionChange(nearest.model, nearest.reasoning, nearest.instanceId);
    }
  };

  const handlePointerCancel = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragPointerIdRef.current !== event.pointerId) return;
    clearDrag();
  };

  return (
    <div
      ref={gridRef}
      className="w-max max-w-[calc(100vw-1rem)] overflow-x-auto px-3.5 py-4"
      data-codex-model-reasoning-grid
    >
      <div
        className="grid items-center"
        style={{
          gridTemplateColumns: `${hasRowProviders ? "1.75rem 4rem" : "4rem"} ${reasoningColumnTemplate}`,
        }}
      >
        <div
          className="mb-2.5 flex h-4 items-center justify-start gap-1"
          style={hasRowProviders ? { gridColumn: "1 / 3", gridRow: 1 } : undefined}
        >
          {props.showFastMode ? (
            <SharedTooltipTrigger
              label={props.fastModeEnabled ? <T>Fast mode on</T> : <T>Fast mode off</T>}
              render={
                <button
                  type="button"
                  aria-label={
                    props.fastModeEnabled ? gt`Turn fast mode off` : gt`Turn fast mode on`
                  }
                  aria-pressed={props.fastModeEnabled}
                  className={cn(
                    "-my-1 flex size-6 cursor-pointer items-center justify-start rounded-lg outline-none transition-colors",
                    "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    props.fastModeEnabled ? "text-white" : "text-muted-foreground",
                  )}
                  onClick={props.onFastModeToggle}
                />
              }
            >
              <ZapIcon
                className="size-3.5"
                fill={props.fastModeEnabled ? "currentColor" : "none"}
              />
            </SharedTooltipTrigger>
          ) : null}
          {props.showContextWindow ? (
            <SharedTooltipTrigger
              label={props.contextWindowEnabled ? <T>1M context on</T> : <T>1M context off</T>}
              render={
                <button
                  type="button"
                  aria-label={
                    props.contextWindowEnabled ? gt`Turn 1M context off` : gt`Turn 1M context on`
                  }
                  aria-pressed={props.contextWindowEnabled}
                  className={cn(
                    "-my-1 flex h-6 min-w-6 w-fit cursor-pointer items-center justify-start rounded-lg text-xs font-bold outline-none transition-colors",
                    "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    props.contextWindowEnabled ? "text-white" : "text-muted-foreground",
                  )}
                  data-context-window-toggle
                  onClick={props.onContextWindowToggle}
                />
              }
            >
              1M
            </SharedTooltipTrigger>
          ) : null}
        </div>

        {props.spec.columns.map((column, columnIndex) => (
          <div
            key={column.id}
            className="mb-2.5 whitespace-nowrap text-center font-medium text-muted-foreground/70 text-xs leading-4"
            style={hasRowProviders ? { gridColumn: columnIndex + 3, gridRow: 1 } : undefined}
          >
            {column.label}
          </div>
        ))}

        {props.spec.rows.map((row, rowIndex) => {
          const isSelectedModel =
            row.model === selectedModel &&
            (row.instanceId === undefined ||
              selectedInstanceId === undefined ||
              row.instanceId === selectedInstanceId);
          const disabledReason = props.getModelDisabledReason?.(row.model, row.instanceId) ?? null;
          // A capped level keeps its id but runs lower, e.g. "High (capped to Medium)".
          const rowReasoningLabels = new Map(
            row.reasoningOptions.map((option) => [option.id, option.label]),
          );
          const variantStyles = MODEL_VARIANT_STYLES[row.variant];
          const selectedReasoningIndex = isSelectedModel
            ? props.spec.columns.findIndex((column) => column.id === selectedReasoning)
            : -1;
          const selectedTrackPercent =
            selectedReasoningIndex < 0
              ? 0
              : ((selectedReasoningIndex + 0.5) / props.spec.columns.length) * 100;

          const providerGroup = providerGroupStarts.get(rowIndex);

          return (
            <div key={`${row.instanceId ?? ""}:${row.model}`} className="contents">
              {providerGroup ? (
                <div
                  className="flex items-center self-stretch"
                  style={{
                    gridColumn: 1,
                    gridRow: `${rowIndex + 2} / span ${providerGroup.span}`,
                  }}
                >
                  <ProviderInstanceIcon
                    driverKind={providerGroup.provider}
                    displayName={providerGroup.label}
                    className="size-3.5"
                    iconClassName={providerGroup.provider === "claudeAgent" ? "size-3" : "size-3.5"}
                  />
                  <svg
                    aria-hidden="true"
                    className="ml-1 shrink-0 text-foreground/12"
                    width={6}
                    height={providerGroup.span * 26}
                    viewBox={`0 0 6 ${providerGroup.span * 26}`}
                    fill="none"
                  >
                    <path
                      d={
                        providerGroup.span > 1
                          ? `M 5.5 13 H 5 A 2 2 0 0 0 3 15 V ${providerGroup.span * 26 - 15} A 2 2 0 0 0 5 ${providerGroup.span * 26 - 13} H 5.5 M 0.5 ${providerGroup.span * 13} H 3`
                          : "M 1 13 H 5"
                      }
                      stroke="currentColor"
                      strokeWidth={1}
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              ) : null}
              <div
                className={cn(
                  "flex items-center font-medium text-sm",
                  hasRowProviders && "pr-2",
                  isSelectedModel ? "text-foreground" : "text-muted-foreground/70",
                )}
                style={hasRowProviders ? { gridColumn: 2, gridRow: rowIndex + 2 } : undefined}
              >
                <span>{row.variant}</span>
              </div>
              <div
                className={cn(
                  "relative grid h-6.5 overflow-hidden transition-colors duration-150",
                  hasRowProviders && !isSelectedModel ? "bg-foreground/[0.08]" : variantStyles.row,
                  rowIndex === 0 && "rounded-t-lg",
                  rowIndex === props.spec.rows.length - 1 && "rounded-b-lg",
                )}
                style={{
                  gridColumn: hasRowProviders ? "3 / -1" : "2 / -1",
                  ...(hasRowProviders ? { gridRow: rowIndex + 2 } : {}),
                  gridTemplateColumns: reasoningColumnTemplate,
                }}
                onKeyDown={moveEffortFocus}
              >
                {selectedTrackPercent > 0 ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-150",
                      variantStyles.fill,
                      rowIndex === 0 && "rounded-tl-lg",
                      rowIndex === props.spec.rows.length - 1 && "rounded-bl-lg",
                    )}
                    style={{ width: `${selectedTrackPercent}%` }}
                  />
                ) : null}
                {props.spec.columns.map((column) => {
                  const rowLabel = rowReasoningLabels.get(column.id);
                  const supported = rowLabel !== undefined;
                  const selected = isSelectedModel && supported && column.id === selectedReasoning;
                  const disabled = !supported || disabledReason !== null;
                  const tooltip =
                    disabledReason ??
                    (!supported
                      ? gt`${{ level: column.label }} reasoning is unavailable for ${{ model: row.variant }}`
                      : rowLabel.includes(CAPPED_EFFORT_LABEL_MARKER)
                        ? rowLabel
                        : null);

                  const cell = (
                    <button
                      key={column.id}
                      type="button"
                      aria-label={gt`${{ model: row.variant }}, ${{ level: rowLabel ?? column.label }} reasoning`}
                      aria-description={tooltip ?? undefined}
                      aria-pressed={selected}
                      className={cn(
                        "group relative z-10 flex h-6.5 touch-none select-none items-center justify-center outline-none",
                        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                        disabled ? "cursor-not-allowed" : "cursor-pointer active:cursor-grabbing",
                      )}
                      data-instance-id={row.instanceId}
                      data-model={row.model}
                      data-reasoning={column.id}
                      data-effort-row
                      data-effort-level={rowLabel}
                      disabled={disabled}
                      onClick={(event) => {
                        if (event.detail === 0) {
                          props.onSelectionChange(row.model, column.id, row.instanceId);
                        }
                      }}
                      onPointerCancel={handlePointerCancel}
                      onPointerDown={(event) =>
                        handlePointerDown(event, {
                          ...(row.instanceId !== undefined ? { instanceId: row.instanceId } : {}),
                          model: row.model,
                          reasoning: column.id,
                        })
                      }
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                    >
                      <span
                        className={cn(
                          "rounded-full transition-[width,height] duration-150",
                          selected
                            ? "size-6.5 bg-white"
                            : cn(
                                "size-2",
                                hasRowProviders && !isSelectedModel
                                  ? "bg-foreground/25 dark:bg-white/25"
                                  : "bg-white/25",
                              ),
                          !disabled && !selected && "group-hover:size-4",
                          !supported && "opacity-20",
                        )}
                      />
                    </button>
                  );
                  if (tooltip === null) return cell;
                  return (
                    <SharedTooltipTrigger
                      key={column.id}
                      render={<span className="grid" />}
                      label={tooltip}
                    >
                      {cell}
                    </SharedTooltipTrigger>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
