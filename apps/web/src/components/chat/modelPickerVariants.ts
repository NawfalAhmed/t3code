const MODEL_VARIANTS = {
  // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
  "gpt-6.2-astra": { family: "GPT 6", variant: "Astra", label: "GPT-6.2 Astra", priority: 0 },
  // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
  "gpt-6.2-sol": { family: "GPT 6", variant: "Sol", label: "GPT-6.2 Sol", priority: 1 },
  // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
  "gpt-6.1-terra": { family: "GPT 6", variant: "Terra", label: "GPT-6.1 Terra", priority: 2 },
  // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
  "gpt-6-luna": { family: "GPT 6", variant: "Luna", label: "GPT-6 Luna", priority: 3 },
  // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
  "claude-fable-5-2": { family: "Claude", variant: "Fable", label: "Fable 5.2", priority: 0 },
  // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
  "claude-opus-5-5": { family: "Claude", variant: "Opus", label: "Opus 5.5", priority: 1 },
  // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
  "claude-sonnet-5-5": { family: "Claude", variant: "Sonnet", label: "Sonnet 5.5", priority: 2 },
  // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
  "claude-haiku-5-5": { family: "Claude", variant: "Haiku", label: "Haiku 5.5", priority: 3 },
} as const;

export const NEON_CLAUDE_GRID_MODELS = [
  {
    slug: "gemini-4-neon",
    driverKind: "antigravity",
    variant: "Neon",
    // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
    label: "Gemini 4 Neon",
  },
  {
    slug: "claude-opus-5-5",
    driverKind: "claudeAgent",
    variant: "Opus",
    // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
    label: "Opus 5.5",
  },
  {
    slug: "claude-sonnet-5-5",
    driverKind: "claudeAgent",
    variant: "Sonnet",
    // oxlint-disable-next-line t3code/no-untranslated-copy -- model name
    label: "Sonnet 5.5",
  },
] as const;

export type ModelVariant =
  | (typeof MODEL_VARIANTS)[keyof typeof MODEL_VARIANTS]["variant"]
  | (typeof NEON_CLAUDE_GRID_MODELS)[number]["variant"];

export function isNeonClaudeGridModel(slug: string, driverKind: string, isCustom = false): boolean {
  if (isCustom) return false;
  const key = slug.toLowerCase();
  return NEON_CLAUDE_GRID_MODELS.some(
    (entry) => entry.slug === key && entry.driverKind === driverKind,
  );
}

/**
 * Resolve the grid row a model slug belongs to. Returns null for custom models,
 * unknown slugs, and slugs claimed by a different driver so the composer falls
 * back to the plain traits picker.
 */
export function getModelPickerVariant(slug: string, driverKind: string, isCustom = false) {
  if (isCustom) return null;
  const key = slug.toLowerCase();
  if (!Object.hasOwn(MODEL_VARIANTS, key)) return null;
  const variant = MODEL_VARIANTS[key as keyof typeof MODEL_VARIANTS];
  const expectedDriver = variant.family === "Claude" ? "claudeAgent" : "codex";
  return driverKind === expectedDriver ? variant : null;
}
