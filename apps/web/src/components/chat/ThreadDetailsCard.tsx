import { useGT } from "gt-react";
import { workspaceAreaProps } from "../../lib/workspaceFocus";
import {
  useLayoutEffect,
  useState,
  type MouseEventHandler,
  type ReactNode,
  type RefObject,
} from "react";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { ScrollArea } from "../ui/scroll-area";
import { cn } from "../../lib/utils";
import { Popover, PopoverPopup, PopoverCreateHandle } from "../ui/popover";
import { selectThreadPanelOpen, useRightPanelStore } from "../../rightPanelStore";
import { useChatCanvas } from "./ChatCanvasContext";
import {
  THREAD_DETAILS_CARD_GAP,
  resolveThreadDetailsCardDensity,
  resolveThreadDetailsFooterLayout,
} from "./threadDetailsCardLayout";
import { observeResize } from "../../lib/observeResize";
import { requestWorkspaceFocus } from "../../lib/workspaceFocus";
import { useOwnerWindow } from "../../lib/ownerWindow";
import { usePanelAnimationSettings, usePanelPresence } from "../../panelAnimations";

export function ThreadDetailsCard({
  threadRef,
  anchor,
  handle,
  contentKey,
  onContextMenu,
  footer,
  children,
}: {
  threadRef: ScopedThreadRef;
  anchor: RefObject<Element | null>;
  handle: ReturnType<typeof PopoverCreateHandle>;
  /** Changes when the set of rendered items changes, so cached heights are measured again. */
  contentKey: string;
  onContextMenu?: MouseEventHandler<HTMLDivElement>;
  /** A second card beside the composer, below the inline card; not shown as a popover. */
  footer?: ReactNode;
  children: (density: "full" | "compact" | "essential") => ReactNode;
}) {
  const gt = useGT();
  const ownerDocument = useOwnerWindow().document;
  const detailsArea = workspaceAreaProps("details", 3, gt`Thread details`);
  const canvas = useChatCanvas();
  const preferredPlacement = canvas?.preferredDetailsCard ?? null;
  const placement = canvas?.detailsCardPlacement ?? null;
  const mode = placement ? "inline" : "popover";
  const topInset = canvas?.detailsCardTopInset ?? 0;
  const inlineOpen = useRightPanelStore((state) =>
    selectThreadPanelOpen(state.threadPanelVisibilityByThreadKey, threadRef, "inline"),
  );
  const popoverOpen = useRightPanelStore((state) =>
    selectThreadPanelOpen(state.threadPanelVisibilityByThreadKey, threadRef, "popover"),
  );
  const { active: panelAnimationsActive, durationMs: panelAnimationDurationMs } =
    usePanelAnimationSettings();
  const inlinePresence = usePanelPresence(
    mode === "inline" && inlineOpen,
    placement,
    panelAnimationsActive && mode === "inline",
    `${threadRef.environmentId}:${threadRef.threadId}`,
    panelAnimationDurationMs,
  );
  const renderedPlacement = inlinePresence.value;
  const measurementKey = `${threadRef.environmentId}:${threadRef.threadId}:${preferredPlacement?.width ?? "popup"}:${contentKey}`;
  const [measurements, setMeasurements] = useState({
    key: measurementKey,
    heights: { full: 0, compact: 0 },
  });
  const contentHeights =
    measurements.key === measurementKey ? measurements.heights : { full: 0, compact: 0 };
  const [footerElement, setFooterElement] = useState<HTMLDivElement | null>(null);
  const footerHeight = canvas?.detailsFooterHeight ?? 0;
  const measureDetailsFooter = canvas?.measureDetailsFooter;
  const footerLayout =
    renderedPlacement && footer
      ? resolveThreadDetailsFooterLayout({
          placement: renderedPlacement,
          footerHeight: footerElement ? footerHeight : 0,
          composerBottom: canvas?.composerBottom ?? null,
          frame: canvas?.layout.frame ?? null,
        })
      : null;
  const height =
    footerLayout?.cardHeight ??
    placement?.height ??
    Math.max(0, (canvas?.container.height ?? 0) - 52);
  const density = resolveThreadDetailsCardDensity(height, contentHeights);
  const measureDetailsCard = canvas?.measureDetailsCard;
  const cardWidth = preferredPlacement?.width;
  // The mode derives from canvas measurements, the preview frame and the
  // inline flag, which live in three stores, so no single write site sees the
  // card leave popover mode. A flag left set would reopen the popover unasked
  // when the card returns to popover mode, so an open popover moves to inline; a card
  // opened as a popover before it measured can turn out to fit beside a preview.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- moves the open flag in the right panel store from popover to inline when the derived mode turns inline
  useLayoutEffect(() => {
    if (mode !== "inline" || !popoverOpen) return;
    const panels = useRightPanelStore.getState();
    panels.setThreadPanelOpen(threadRef, "popover", false);
    panels.setThreadPanelOpen(threadRef, "inline", true);
  }, [mode, popoverOpen, threadRef]);
  const [contentElement, setContentElement] = useState<HTMLDivElement | null>(null);
  const { environmentId, threadId } = threadRef;
  // Re-measures when the density or measurement key changes, so each density's
  // height is measured once it renders.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- measures the card's DOM height via ResizeObserver and reports it to the canvas
  useLayoutEffect(() => {
    const element = contentElement;
    if (!element || density === "essential") return;
    const measure = () => {
      const frame = element.closest<HTMLElement>("[data-thread-details-card]");
      const next = element.offsetHeight + (frame ? frame.offsetHeight - frame.clientHeight : 0);
      // PR and issue lists, servers, repositories, tasks, lineage, side chats and automations scroll as they grow.
      // Counting them toward density would hide the section and workspace controls when the user asks to see more.
      const lists = element.querySelectorAll<HTMLElement>(
        "[data-thread-relationships-panel], [data-thread-side-chats-panel], [data-thread-details-pr-list], [data-thread-details-issue-list], [data-thread-automations-panel], [data-thread-details-server-overflow], [data-thread-details-repository-overflow], [data-thread-details-task-list]",
      );
      const fittingHeight =
        next - Array.from(lists).reduce((sum, list) => sum + list.offsetHeight, 0);
      setMeasurements((current) => {
        const heights = current.key === measurementKey ? current.heights : { full: 0, compact: 0 };
        return current.key === measurementKey && heights[density] === fittingHeight
          ? current
          : { key: measurementKey, heights: { ...heights, [density]: fittingHeight } };
      });
      // Only the laid-out DOM knows the full card height, and the canvas keeps preview
      // frames clear of it, so it is reported from this measure effect.
      if (density === "full" && cardWidth !== undefined) {
        measureDetailsCard?.({
          threadRef: { environmentId, threadId },
          width: cardWidth,
          fullContentHeight: next,
        });
      }
    };
    measure();
    return observeResize(element, measure);
  }, [
    contentElement,
    density,
    measurementKey,
    cardWidth,
    measureDetailsCard,
    environmentId,
    threadId,
  ]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- measures the footer's DOM height via ResizeObserver so the card and preview leave room for it
  useLayoutEffect(() => {
    if (!footerElement || !measureDetailsFooter) return;
    const measure = () => measureDetailsFooter(footerElement.offsetHeight);
    measure();
    const stopObserving = observeResize(footerElement, measure);
    return () => {
      stopObserving();
      measureDetailsFooter(0);
    };
  }, [footerElement, measureDetailsFooter]);
  const card = (
    <div
      className={cn(
        "dropdown-glass isolate contain-paint grid max-h-full grid-rows-[minmax(0,1fr)] overflow-hidden rounded-2xl",
        mode === "popover" &&
          "max-h-[min(calc(100dvh-6.5rem),calc(var(--available-height,100dvh)-1rem))]",
      )}
      style={placement ? { maxHeight: height } : undefined}
      onContextMenu={onContextMenu}
      data-thread-details-card
    >
      <ScrollArea scrollFade className="min-h-0">
        <div ref={setContentElement}>{children(density)}</div>
      </ScrollArea>
    </div>
  );
  return (
    <Popover
      handle={handle}
      open={mode === "popover" && popoverOpen}
      onOpenChange={(open, details) => {
        // Escape during a block drag cancels the drag, which listens on the document.
        if (
          !open &&
          details.reason === "escape-key" &&
          details.event.target instanceof Element &&
          details.event.target.closest("[aria-roledescription='sortable'][aria-pressed='true']")
        ) {
          details.cancel();
          details.allowPropagation();
          return;
        }
        const target =
          details.reason === "focus-out"
            ? (details.event as FocusEvent).relatedTarget
            : details.reason === "outside-press"
              ? details.event.target
              : null;
        if (!open && target instanceof Element && target.closest("[data-thread-find-bar]")) {
          details.cancel();
          return;
        }
        useRightPanelStore.getState().setThreadPanelOpen(threadRef, "popover", open);
      }}
    >
      {renderedPlacement ? (
        <aside
          {...detailsArea}
          data-workspace-focus-key={`details:${threadRef.environmentId}:${threadRef.threadId}`}
          data-workspace-unavailable={!inlineOpen || undefined}
          aria-hidden={!inlineOpen || undefined}
          inert={!inlineOpen}
          // Skip the return transition to avoid overlapping the rising preview.
          className={cn(
            "absolute z-20",
            "[[data-panel-animations=true]_&]:transition-[opacity,translate] [[data-panel-animations=true]_&]:duration-(--panel-animation-duration) [[data-panel-animations=true]_&]:ease-out",
            topInset > 0 && "[[data-panel-animations=true]_&]:transition-[top,opacity,translate]",
            inlineOpen
              ? "[[data-panel-animations=true]_&]:starting:translate-x-4 [[data-panel-animations=true]_&]:starting:opacity-0"
              : "pointer-events-none translate-x-4 opacity-0",
          )}
          style={{
            right: renderedPlacement.right,
            top: renderedPlacement.y,
            width: renderedPlacement.width,
            maxHeight: height,
          }}
          data-density={density}
          data-thread-details-panel="inline"
        >
          {card}
        </aside>
      ) : null}
      {renderedPlacement && footerLayout ? (
        <div
          ref={setFooterElement}
          aria-hidden={!inlineOpen || undefined}
          inert={!inlineOpen}
          className={cn(
            "absolute z-20",
            "[[data-panel-animations=true]_&]:transition-[opacity,translate] [[data-panel-animations=true]_&]:duration-(--panel-animation-duration) [[data-panel-animations=true]_&]:ease-out",
            inlineOpen
              ? "[[data-panel-animations=true]_&]:starting:translate-x-4 [[data-panel-animations=true]_&]:starting:opacity-0"
              : "pointer-events-none translate-x-4 opacity-0",
            !footerLayout.visible && "invisible",
          )}
          style={{
            right: renderedPlacement.right,
            bottom: (canvas?.container.height ?? 0) - footerLayout.bottom,
            width: renderedPlacement.width,
          }}
        >
          {/* min-h-36 is the resting composer input plus its context strip, so the two read as a pair. */}
          <div className="isolate flex min-h-36 flex-col overflow-hidden rounded-2xl border border-foreground/10 bg-popover/40 backdrop-blur-(--glass-blur) empty:hidden">
            {footer}
          </div>
        </div>
      ) : null}
      {/* Rendered in both modes: base-ui keeps a popup that unmounts mid-open
          mounted, because its exit animation never finishes. Staying in the tree
          lets it close cleanly when the card switches inline. */}
      <PopoverPopup
        {...(mode === "popover" ? detailsArea : {})}
        role="dialog"
        data-workspace-focus-key={`details:${threadRef.environmentId}:${threadRef.threadId}`}
        initialFocus={() => {
          requestWorkspaceFocus({ area: "details" }, ownerDocument);
          return false;
        }}
        anchor={anchor}
        align="end"
        // Account for the find panel's 8px card padding.
        alignOffset={THREAD_DETAILS_CARD_GAP - 8}
        collisionAvoidance={{ side: "shift", align: "shift", fallbackAxisSide: "none" }}
        side="bottom"
        sideOffset={topInset}
        variant="panel"
        padding="none"
      >
        {mode === "popover" ? (
          <div data-density={density} data-thread-details-panel="popover">
            {card}
          </div>
        ) : null}
      </PopoverPopup>
    </Popover>
  );
}
