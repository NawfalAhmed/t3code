import {
  ProviderDriverKind,
  ProviderInstanceId,
  type ProviderOptionDescriptor,
  type ServerProviderModel,
} from "@t3tools/contracts";
import { createModelCapabilities } from "@t3tools/shared/model";
import { describe, expect, it } from "vite-plus/test";

import type { ProviderInstanceEntry } from "../../providerInstances";
import {
  buildModelReasoningGridSpec,
  buildNeonClaudeGridSpec,
  findNearestModelReasoningPoint,
} from "./ModelReasoningGrid";

function model(
  slug: string,
  reasoningOptions: ReadonlyArray<{ id: string; label: string }>,
  isCustom = false,
  descriptorId = "reasoningEffort",
): ServerProviderModel {
  const reasoning: ProviderOptionDescriptor = {
    id: descriptorId,
    label: "Reasoning",
    type: "select",
    options: [...reasoningOptions],
  };
  return {
    slug,
    name: slug,
    isCustom,
    capabilities: createModelCapabilities({ optionDescriptors: [reasoning] }),
  };
}

describe("buildModelReasoningGridSpec", () => {
  it("builds ordered model rows and reasoning columns for a Codex variant family", () => {
    const spec = buildModelReasoningGridSpec({
      provider: ProviderDriverKind.make("codex"),
      model: "gpt-6-luna",
      models: [
        model("gpt-6-luna", [
          { id: "low", label: "Low" },
          { id: "medium", label: "Medium" },
        ]),
        model("gpt-6.2-sol", [
          { id: "high", label: "High" },
          { id: "xhigh", label: "Extra High" },
        ]),
      ],
      modelOptions: [{ id: "reasoningEffort", value: "high" }],
    });

    expect(spec?.rows.map(({ model: slug, label, variant }) => ({ slug, label, variant }))).toEqual(
      [
        { slug: "gpt-6.2-sol", label: "GPT-6.2 Sol", variant: "Sol" },
        { slug: "gpt-6-luna", label: "GPT-6 Luna", variant: "Luna" },
      ],
    );
    expect(spec?.columns).toEqual([
      { id: "low", label: "Low" },
      { id: "medium", label: "Medium" },
      { id: "high", label: "High" },
      { id: "xhigh", label: "XHigh" },
    ]);
  });

  it("excludes custom shadows and models outside the active family", () => {
    const spec = buildModelReasoningGridSpec({
      provider: ProviderDriverKind.make("codex"),
      model: "gpt-6.2-sol",
      models: [
        model("gpt-6.2-sol", [{ id: "high", label: "High" }]),
        model("gpt-6-luna", [{ id: "high", label: "High" }], true),
        model("gpt-7-luna", [{ id: "high", label: "High" }]),
      ],
      modelOptions: undefined,
    });

    expect(spec?.rows.map((row) => row.model)).toEqual(["gpt-6.2-sol"]);
  });

  it("falls back to the existing traits menu outside supported Codex variants", () => {
    const models = [model("gpt-6.2-sol", [{ id: "high", label: "High" }])];
    expect(
      buildModelReasoningGridSpec({
        provider: ProviderDriverKind.make("claudeAgent"),
        model: "gpt-6.2-sol",
        models,
        modelOptions: undefined,
      }),
    ).toBeNull();
    expect(
      buildModelReasoningGridSpec({
        provider: ProviderDriverKind.make("codex"),
        model: "gpt-5.4",
        models,
        modelOptions: undefined,
      }),
    ).toBeNull();
  });
});

describe("findNearestModelReasoningPoint", () => {
  const points = [
    { model: "sol", reasoning: "low", x: 20, y: 20 },
    { model: "sol", reasoning: "high", x: 100, y: 20 },
    { model: "luna", reasoning: "low", x: 20, y: 100 },
    { model: "luna", reasoning: "high", x: 100, y: 100 },
  ];

  it("snaps horizontally and vertically to the nearest available point", () => {
    expect(findNearestModelReasoningPoint(points, 91, 28)).toEqual({
      model: "sol",
      reasoning: "high",
    });
    expect(findNearestModelReasoningPoint(points, 28, 91)).toEqual({
      model: "luna",
      reasoning: "low",
    });
  });

  it("returns null when there are no available points", () => {
    expect(findNearestModelReasoningPoint([], 50, 50)).toBeNull();
  });
});

describe("expanded model families", () => {
  const options = [
    { id: "high", label: "High" },
    { id: "max", label: "Max" },
  ];

  it("includes Terra between Sol and Luna from every active Codex variant", () => {
    const slugs = ["gpt-6-luna", "gpt-6.1-terra", "gpt-6.2-sol", "gpt-6.3-astra"];
    for (const active of slugs) {
      const spec = buildModelReasoningGridSpec({
        provider: ProviderDriverKind.make("codex"),
        model: active,
        models: slugs.map((slug) => model(slug, options)),
        modelOptions: undefined,
      });
      expect(spec?.rows.map((row) => row.variant)).toEqual(["Astra", "Sol", "Terra", "Luna"]);
    }
  });

  it("uses Claude effort capabilities and excludes legacy models", () => {
    const slugs = [
      "claude-fable-5-2",
      "claude-sonnet-5-6",
      "claude-opus-5-6",
      "claude-haiku-5-5",
      "claude-opus-5-5",
      "claude-opus-5",
    ];
    for (const active of slugs.slice(0, 4)) {
      const spec = buildModelReasoningGridSpec({
        provider: ProviderDriverKind.make("claudeAgent"),
        model: active,
        models: slugs.map((slug) => model(slug, options, false, "effort")),
        modelOptions: [{ id: "effort", value: "max" }],
      });
      expect(spec?.rows.map((row) => row.variant)).toEqual(["Fable", "Opus", "Sonnet", "Haiku"]);
      expect(spec?.rows.map((row) => row.label)).toEqual([
        "Fable 5.2",
        "Opus 5.6",
        "Sonnet 5.6",
        "Haiku 5.5",
      ]);
      expect(
        spec?.rows.every((row) => row.reasoningOptions.every((option) => option.id !== "max")),
      ).toBe(true);
      expect(spec?.columns.at(-1)?.id).toBe("xhigh");
    }
  });
});

describe("buildNeonClaudeGridSpec", () => {
  const levels = [
    { id: "low", label: "Low" },
    { id: "medium", label: "Medium" },
    { id: "high", label: "High" },
    { id: "xhigh", label: "Extra High" },
  ];

  function instanceEntry(
    instanceId: string,
    driverKind: "antigravity" | "claudeAgent",
    models: ReadonlyArray<ServerProviderModel>,
    status: ProviderInstanceEntry["status"] = "ready",
  ): ProviderInstanceEntry {
    return {
      instanceId: ProviderInstanceId.make(instanceId),
      driverKind: ProviderDriverKind.make(driverKind),
      displayName: instanceId,
      enabled: true,
      installed: true,
      status,
      isDefault: instanceId === driverKind,
      isAvailable: status === "ready",
      snapshot: {} as ProviderInstanceEntry["snapshot"],
      models,
    };
  }

  const antigravityNeon: ServerProviderModel = {
    slug: "gemini-4-neon",
    name: "Gemini 4 Neon",
    isCustom: false,
    capabilities: createModelCapabilities({
      optionDescriptors: [
        {
          id: "thought_level",
          label: "Thinking Level",
          type: "select",
          role: "reasoning",
          options: [
            { id: "low", label: "Low" },
            { id: "medium", label: "Medium" },
            { id: "high", label: "High" },
            { id: "xhigh", label: "Extra" },
          ],
          currentValue: "medium",
        },
      ],
    }),
  };

  const antigravityEntry = instanceEntry("antigravity", "antigravity", [
    antigravityNeon,
    model("claude-opus-5-6", levels.slice(0, 3), false, "thought_level"),
  ]);
  const claudeEntry = instanceEntry("claudeAgent", "claudeAgent", [
    model("claude-sonnet-5-6", levels, false, "effort"),
    model("claude-opus-5-6", levels, false, "effort"),
    model("claude-haiku-5-5", levels, false, "effort"),
  ]);

  it.each([
    {
      provider: "antigravity" as const,
      instanceId: "antigravity",
      model: "gemini-4-neon",
    },
    {
      provider: "claudeAgent" as const,
      instanceId: "claudeAgent",
      model: "claude-opus-5-6",
    },
    {
      provider: "claudeAgent" as const,
      instanceId: "claudeAgent",
      model: "claude-sonnet-5-6",
    },
  ])(
    "orders Neon, Opus, Sonnet across Antigravity and Claude when $model is active",
    ({ provider, instanceId, model: activeModel }) => {
      const spec = buildNeonClaudeGridSpec({
        selectedProvider: ProviderDriverKind.make(provider),
        selectedInstanceId: ProviderInstanceId.make(instanceId),
        selectedModel: activeModel,
        providerInstanceEntries: [claudeEntry, antigravityEntry],
      });

      expect(
        spec?.rows.map((row) => ({
          instanceId: row.instanceId,
          provider: row.provider,
          model: row.model,
          variant: row.variant,
          label: row.label,
          levels: row.reasoningOptions.map((option) => option.id),
        })),
      ).toEqual([
        {
          instanceId: ProviderInstanceId.make("antigravity"),
          provider: ProviderDriverKind.make("antigravity"),
          model: "gemini-4-neon",
          variant: "Neon",
          label: "Gemini 4 Neon",
          levels: ["low", "medium", "high", "xhigh"],
        },
        {
          instanceId: ProviderInstanceId.make("claudeAgent"),
          provider: ProviderDriverKind.make("claudeAgent"),
          model: "claude-opus-5-6",
          variant: "Opus",
          label: "Opus 5.6",
          levels: ["low", "medium", "high", "xhigh"],
        },
        {
          instanceId: ProviderInstanceId.make("claudeAgent"),
          provider: ProviderDriverKind.make("claudeAgent"),
          model: "claude-sonnet-5-6",
          variant: "Sonnet",
          label: "Sonnet 5.6",
          levels: ["low", "medium", "high", "xhigh"],
        },
      ]);
    },
  );

  it("omits other-driver rows when the thread is locked to a provider", () => {
    const spec = buildNeonClaudeGridSpec({
      selectedProvider: ProviderDriverKind.make("claudeAgent"),
      selectedInstanceId: ProviderInstanceId.make("claudeAgent"),
      selectedModel: "claude-opus-5-6",
      providerInstanceEntries: [antigravityEntry, claudeEntry],
      lockedProvider: ProviderDriverKind.make("claudeAgent"),
    });

    expect(spec?.rows.map((row) => row.variant)).toEqual(["Opus", "Sonnet"]);
  });

  it("keeps the selected custom instance on its driver rows", () => {
    const claudeWork = instanceEntry("claude_work", "claudeAgent", claudeEntry.models);
    const spec = buildNeonClaudeGridSpec({
      selectedProvider: ProviderDriverKind.make("claudeAgent"),
      selectedInstanceId: claudeWork.instanceId,
      selectedModel: "claude-opus-5-6",
      providerInstanceEntries: [antigravityEntry, claudeEntry, claudeWork],
    });

    expect(spec?.rows.map((row) => [row.variant, row.instanceId])).toEqual([
      ["Neon", ProviderInstanceId.make("antigravity")],
      ["Opus", ProviderInstanceId.make("claude_work")],
      ["Sonnet", ProviderInstanceId.make("claude_work")],
    ]);
  });

  it("returns null outside the three supported models or when Antigravity Opus is selected", () => {
    expect(
      buildNeonClaudeGridSpec({
        selectedProvider: ProviderDriverKind.make("antigravity"),
        selectedInstanceId: ProviderInstanceId.make("antigravity"),
        selectedModel: "claude-opus-5-6",
        providerInstanceEntries: [antigravityEntry, claudeEntry],
      }),
    ).toBeNull();
    expect(
      buildNeonClaudeGridSpec({
        selectedProvider: ProviderDriverKind.make("claudeAgent"),
        selectedInstanceId: ProviderInstanceId.make("claudeAgent"),
        selectedModel: "claude-haiku-5-5",
        providerInstanceEntries: [antigravityEntry, claudeEntry],
      }),
    ).toBeNull();
  });

  it("preserves instanceId when snapping drag points across providers", () => {
    const nearest = findNearestModelReasoningPoint(
      [
        {
          instanceId: ProviderInstanceId.make("antigravity"),
          model: "gemini-4-neon",
          reasoning: "xhigh",
          x: 100,
          y: 20,
        },
        {
          instanceId: ProviderInstanceId.make("claudeAgent"),
          model: "claude-opus-5-6",
          reasoning: "high",
          x: 70,
          y: 50,
        },
      ],
      96,
      24,
    );
    expect(nearest).toEqual({
      instanceId: ProviderInstanceId.make("antigravity"),
      model: "gemini-4-neon",
      reasoning: "xhigh",
    });
  });
});
