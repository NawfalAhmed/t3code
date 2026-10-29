import { describe, expect, it } from "vite-plus/test";

import { effortGaugeAngle, resolveEffortGlyph } from "./EffortGlyph";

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

  const codex = descriptor(["low", "medium", "high", "xhigh", "max", "ultra"]);

  it("fills bars up to the current level and leaves max and workflow levels off the scale", () => {
    for (const model of [claude, codex]) {
      expect(resolveEffortGlyph(model, "xhigh")).toEqual({
        count: 4,
        filled: 4,
        special: null,
        label: "Xhigh",
      });
    }
  });
});

describe("effortGaugeAngle", () => {
  it("sweeps the needle from left to right and rests off at the arc's start", () => {
    expect([1, 2, 3, 4].map((filled) => effortGaugeAngle(4, filled))).toEqual([180, 120, 60, 0]);
    expect(effortGaugeAngle(4, 0)).toBe(210);
    expect(effortGaugeAngle(1, 1)).toBe(0);
  });
});
