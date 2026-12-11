import { describe, expect, it } from "vite-plus/test";

import { getModelPickerVariant, isNeonClaudeGridModel } from "./modelPickerVariants";

describe("getModelPickerVariant", () => {
  it("groups the GPT and Claude families with their row order", () => {
    expect(getModelPickerVariant("gpt-6.2-astra", "codex")).toMatchObject({
      family: "GPT 6",
      variant: "Astra",
      label: "GPT-6.2 Astra",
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
    expect(getModelPickerVariant("gpt-6.2-astra", "claudeAgent")).toBeNull();
    expect(getModelPickerVariant("claude-opus-5-5", "codex")).toBeNull();
  });

  it("ignores custom, legacy and unknown models", () => {
    expect(getModelPickerVariant("claude-opus-5-5", "claudeAgent", true)).toBeNull();
    expect(getModelPickerVariant("claude-fable-5", "claudeAgent")).toBeNull();
    expect(getModelPickerVariant("claude-opus-5", "claudeAgent")).toBeNull();
    expect(getModelPickerVariant("gpt-6.1-sol", "codex")).toBeNull();
    expect(getModelPickerVariant("gpt-6-astra", "codex")).toBeNull();
    expect(getModelPickerVariant("gpt-5.6-sol", "codex")).toBeNull();
    expect(getModelPickerVariant("gpt-5.5", "codex")).toBeNull();
  });
});

describe("isNeonClaudeGridModel", () => {
  it("matches Neon on Antigravity and Opus 5.5 / Sonnet 5.5 on Claude Code", () => {
    expect(isNeonClaudeGridModel("gemini-4-neon", "antigravity")).toBe(true);
    expect(isNeonClaudeGridModel("claude-opus-5-5", "claudeAgent")).toBe(true);
    expect(isNeonClaudeGridModel("claude-sonnet-5-5", "claudeAgent")).toBe(true);
  });

  it("rejects mismatched providers, custom models, and other models", () => {
    expect(isNeonClaudeGridModel("claude-opus-5-5", "antigravity")).toBe(false);
    expect(isNeonClaudeGridModel("claude-sonnet-5-5", "antigravity")).toBe(false);
    expect(isNeonClaudeGridModel("gemini-4-neon", "claudeAgent")).toBe(false);
    expect(isNeonClaudeGridModel("gemini-4-neon", "antigravity", true)).toBe(false);
    expect(isNeonClaudeGridModel("claude-haiku-5-5", "claudeAgent")).toBe(false);
    expect(isNeonClaudeGridModel("gpt-6.2-sol", "codex")).toBe(false);
  });
});
