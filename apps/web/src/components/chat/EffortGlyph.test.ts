import { describe, expect, it } from "vite-plus/test";

import { effortGaugeAngle, effortGaugeColor, resolveEffortGlyph } from "./EffortGlyph";

const descriptor = (ids: ReadonlyArray<string>, promptInjectedValues?: ReadonlyArray<string>) => ({
  id: "effort",
  label: "Reasoning",
  type: "select" as const,
  options: ids.map((id) => ({ id, label: id[0]!.toUpperCase() + id.slice(1) })),
  ...(promptInjectedValues ? { promptInjectedValues } : {}),
});

describe("resolveEffortGlyph", () => {
  const claude = descriptor(
    ["low", "medium", "high", "xhigh", "max", "ultracode", "ultrathink"],
    ["ultrathink"],
  );

  const codex = descriptor(["low", "medium", "high", "xhigh", "max", "ultra", "persistent"]);

  const fx = descriptor(["auto", "low", "medium", "high", "xhigh", "max"]);

  it("fills bars up to the current level and leaves max and workflow levels off the scale", () => {
    for (const model of [claude, codex, fx]) {
      expect(resolveEffortGlyph(model, "xhigh")).toEqual({
        count: 4,
        filled: 4,
        special: null,
        label: "Xhigh",
      });
    }
  });

  it("names Auto instead of filling a bar for it", () => {
    expect(resolveEffortGlyph(fx, "auto")).toEqual({
      count: 4,
      filled: 4,
      special: "Auto",
      label: "Auto",
    });
  });
});

describe("effortGaugeAngle", () => {
  it("sweeps the needle from left to right and rests off at the arc's start", () => {
    expect([1, 2, 3, 4].map((filled) => effortGaugeAngle(4, filled))).toEqual([180, 120, 60, 0]);
    expect(effortGaugeAngle(4, 0)).toBe(210);
    expect(effortGaugeAngle(1, 1)).toBe(0);
  });
});

describe("effortGaugeColor", () => {
  it("maps effort levels from muted blue through green and yellow-green to orange, leaving off neutral", () => {
    expect(effortGaugeColor(4, 0)).toBeUndefined();
    expect([1, 2, 3, 4].map((filled) => effortGaugeColor(4, filled))).toEqual([
      "color-mix(in srgb, var(--info-foreground) 66%, currentColor)",
      "color-mix(in srgb, var(--success-foreground) 38%, currentColor)",
      "color-mix(in srgb, color-mix(in srgb, var(--success-foreground) 50%, var(--warning-foreground)) 54%, currentColor)",
      "color-mix(in srgb, color-mix(in srgb, var(--warning-foreground) 55%, var(--error-foreground)) 54%, currentColor)",
    ]);
  });
});
