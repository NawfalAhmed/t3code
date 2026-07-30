import { describe, expect, it } from "vite-plus/test";

import { getModelPickerVariant } from "./modelPickerVariants";

describe("getModelPickerVariant", () => {
  it("groups the GPT and Claude families with their row order", () => {
    expect(getModelPickerVariant("gpt-6.3-astra", "codex")).toMatchObject({
      family: "GPT 6",
      variant: "Astra",
      label: "GPT-6.3 Astra",
      priority: 0,
    });
    expect(getModelPickerVariant("gpt-6-luna", "codex")).toMatchObject({
      family: "GPT 6",
      variant: "Luna",
      label: "GPT-6 Luna",
      priority: 3,
    });
    expect(getModelPickerVariant("claude-fable-5-2", "claudeAgent")).toMatchObject({
      family: "Claude",
      variant: "Fable",
      label: "Fable 5.2",
      priority: 0,
    });
  });

  it("ignores slugs claimed by another driver", () => {
    expect(getModelPickerVariant("gpt-6.3-astra", "claudeAgent")).toBeNull();
    expect(getModelPickerVariant("claude-opus-5-6", "codex")).toBeNull();
  });

  it("ignores custom, legacy and unknown models", () => {
    expect(getModelPickerVariant("claude-opus-5-6", "claudeAgent", true)).toBeNull();
    expect(getModelPickerVariant("claude-opus-5-5", "claudeAgent")).toBeNull();
    expect(getModelPickerVariant("gpt-6.2-astra", "codex")).toBeNull();
    expect(getModelPickerVariant("unknown-model", "codex")).toBeNull();
  });
});
