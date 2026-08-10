import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";
import {
  createChatCanvasStore,
  resolveChatCanvasModel,
  type ChatCanvasMeasurements,
} from "./canvasStore";

const threadRef = {
  environmentId: EnvironmentId.make("environment-1"),
  threadId: ThreadId.make("thread-1"),
};
const measurements = (width: number, height = 900): ChatCanvasMeasurements => ({
  width,
  height,
  padding: 48,
  maxChatWidth: 768,
  maxHtmlPreviewWidth: 768,
  minChatWidth: 640,
  detailsCardWidth: 280,
  composerHeight: 180,
  composerBottom: null,
  timelineGutter: 0,
  findBar: null,
});

describe("chat canvas model", () => {
  it("shows the details card inline only where the canvas fits it beside the chat", () => {
    const resolve = (width: number, narrowestWidth = width) =>
      resolveChatCanvasModel({
        measurements: { ...measurements(width), narrowestWidth },
        detailsCardMeasurement: null,
        threadRef,
        preview: null,
        detailsCardInlineOpen: true,
      }).detailsCardMode;
    expect(resolve(1400)).toBe("inline");
    expect(resolve(900)).toBe("popover");
    expect(resolve(1400, 900)).toBe("popover");
  });

  it("gives a closed card the presentation it opens in beside a dragged preview", () => {
    const resolve = (detailsCardInlineOpen: boolean, fullContentHeight: number | null = 400) =>
      resolveChatCanvasModel({
        measurements: measurements(1100, 300),
        detailsCardMeasurement:
          fullContentHeight === null ? null : { threadRef, width: 280, fullContentHeight },
        threadRef,
        preview: {
          key: "browser:one",
          width: 320,
          position: { x: 760, y: 150 },
          source: { width: 1600, height: 1000 },
        },
        detailsCardInlineOpen,
      });
    const closed = resolve(false);
    expect(resolve(true).detailsCardMode).toBe("popover");
    expect(closed.detailsCardMode).toBe("popover");
    // A card that has never measured is assumed to fill its column until it does.
    expect(resolve(false, null).detailsCardMode).toBe("popover");
    // A closed card still leaves the chat lane and the preview where they were.
    expect(closed.layout).toEqual(resolve(false, 0).layout);
  });

  it("keeps the details card inline when its footer lifts a preview into it", () => {
    const resolve = (detailsFooterHeight: number) =>
      resolveChatCanvasModel({
        measurements: { ...measurements(1100, 600), composerHeight: 150, composerBottom: 580 },
        detailsCardMeasurement: { threadRef, width: 280, fullContentHeight: 200 },
        detailsFooterHeight,
        threadRef,
        preview: {
          key: "browser:one",
          width: null,
          position: null,
          source: { width: 800, height: 1000 },
        },
        detailsCardInlineOpen: true,
      });
    // Popover mode unmounts the footer and zeroes its height, so a mode that depends on the
    // height never settles and React stops the render loop with an error.
    expect(resolve(0).detailsCardMode).toBe("inline");
    expect(resolve(144).detailsCardMode).toBe("inline");
  });

  it("keeps state identity when a measurement repeats", () => {
    const store = createChatCanvasStore();
    store.getState().setMeasurements(measurements(1400), false);
    const before = store.getState();
    store.getState().setMeasurements(measurements(1400), false);
    store.getState().measureDetailsCard({ threadRef, width: 280, fullContentHeight: 300 });
    const measured = store.getState();
    store.getState().measureDetailsCard({ threadRef, width: 280, fullContentHeight: 300 });
    expect(measured.measurements).toBe(before.measurements);
    expect(store.getState()).toBe(measured);
    store.getState().setMeasurements({ ...measurements(1400), narrowestWidth: 900 }, false);
    expect(store.getState().measurements.narrowestWidth).toBe(900);
    expect(store.getState()).not.toBe(measured);
  });
});
