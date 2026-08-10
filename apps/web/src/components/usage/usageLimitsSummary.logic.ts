import {
  ProviderDriverKind,
  type ServerProvider,
  type ServerProviderUsageWindow,
} from "@t3tools/contracts";
import {
  collectLimitAccounts,
  collectLimitPools,
  type LimitPoolWindow,
} from "@t3tools/shared/usageLimits";
import { formatDuration } from "@t3tools/shared/usageLimitsCopy";
import { mSource, msg, type Msg } from "gt-react";
import type { MessageResolver } from "~/i18n/messages";

const DAY = 24 * 60 * 60 * 1_000;

/** How close a reset must be before it is called out. Kinds left out never are. */
const RESET_SOON_WITHIN: Partial<Record<ServerProviderUsageWindow["kind"], number>> = {
  session: 30 * 60 * 1_000,
  weekly: 12 * 60 * 60 * 1_000,
};

const resetDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
});

/** Column headings; a kind without a word of its own takes the provider's name for the window. */
const KIND_PREFIX: Record<ServerProviderUsageWindow["kind"], string | Msg | null> = {
  session: msg({ context: "column heading for the five-hour usage limit" })`5hr`,
  weekly: msg({ context: "column heading for the weekly usage limit" })`Week`,
  monthly: msg({ context: "column heading for the monthly usage limit" })`Month`,
  other: null,
};

export interface UsageLimitsSummaryWindow {
  readonly id: string;
  readonly kind: ServerProviderUsageWindow["kind"];
  /** The provider's own name for the window, for the spoken summary. */
  readonly label: string;
  readonly prefix: string;
  readonly remainingPercent: number;
  /** `3h 10m` while the reset is less than a day out, else `27 Sept`. */
  readonly reset: string | null;
  readonly resetSoon: boolean;
}

export interface UsageLimitsSummaryEntry {
  readonly id: string;
  readonly driver: ServerProvider["driver"];
  /** Secondary provider badge when one driver meters another provider's models separately (e.g. Antigravity's Claude/GPT pool). */
  readonly secondaryDriver?: ServerProvider["driver"];
  /** Session first, then weekly, monthly, other: one window per kind. */
  readonly windows: readonly UsageLimitsSummaryWindow[];
  /** Banked reset credits across the pool's accounts; null when none of them report any. */
  readonly resetCredits: number | null;
}

function isAntigravityThirdPartyWindow(window: Pick<LimitPoolWindow, "id" | "label">): boolean {
  const idPrefix = window.id.match(/^(.+)-[^-]+$/)?.[1]?.toLowerCase() ?? window.id.toLowerCase();
  if (idPrefix === "3p" || idPrefix.startsWith("3p-")) return true;
  const separator = window.label.indexOf(" · ");
  const labelGroup = separator > 0 ? window.label.slice(0, separator).trim().toLowerCase() : null;
  return labelGroup !== null && (labelGroup.includes("claude") || labelGroup.includes("gpt"));
}

function summarizeWindows(
  poolWindows: readonly LimitPoolWindow[],
  now: number,
  resolve: MessageResolver,
): readonly UsageLimitsSummaryWindow[] {
  const seen = new Set<ServerProviderUsageWindow["kind"]>();
  return poolWindows.flatMap((window) => {
    if (seen.has(window.kind)) {
      return [];
    }
    seen.add(window.kind);
    const untilReset = (window.resets[0]?.at ?? Infinity) - now;
    const prefix = KIND_PREFIX[window.kind];
    return [
      {
        id: `${window.kind}:${window.id}`,
        kind: window.kind,
        label: window.label,
        prefix: prefix ? resolve(prefix) : window.label,
        remainingPercent: window.remainingPercent,
        reset: formatReset(window, now, resolve),
        resetSoon: untilReset <= (RESET_SOON_WITHIN[window.kind] ?? -Infinity),
      },
    ];
  });
}

// Pooled from the same accounts as Usage → Limits so the two views never disagree.
// A row fits two figures, so only the first window of each kind makes it in
// (Claude reports model-scoped allowances as extra weeklies; Antigravity splits Gemini and
// third-party Claude/GPT models into separate pools); the page has the rest.
export function resolveUsageLimitsSummary(
  presentations: Parameters<typeof collectLimitAccounts>[0],
  now: number,
  resolve: MessageResolver = mSource,
): readonly UsageLimitsSummaryEntry[] {
  const rows = collectLimitPools(collectLimitAccounts(presentations), now).flatMap((pool) => {
    const credits = pool.accounts.flatMap(
      (account) => account.limits.resetCredits?.availableCount ?? [],
    );
    const resetCredits = credits.length === 0 ? null : credits.reduce((a, b) => a + b, 0);
    if (pool.driver === "antigravity") {
      const primaryWindows = summarizeWindows(
        pool.windows.filter((window) => !isAntigravityThirdPartyWindow(window)),
        now,
        resolve,
      );
      const thirdPartyWindows = summarizeWindows(
        pool.windows.filter((window) => isAntigravityThirdPartyWindow(window)),
        now,
        resolve,
      );
      const entries: UsageLimitsSummaryEntry[] = [];
      if (primaryWindows.length > 0) {
        entries.push({
          id: String(pool.driver),
          driver: pool.driver,
          windows: primaryWindows,
          resetCredits,
        });
      }
      if (thirdPartyWindows.length > 0) {
        entries.push({
          id: `${pool.driver}:3p`,
          driver: pool.driver,
          secondaryDriver: ProviderDriverKind.make("claudeAgent"),
          windows: thirdPartyWindows,
          resetCredits: primaryWindows.length === 0 ? resetCredits : null,
        });
      }
      return entries;
    }
    const windows = summarizeWindows(pool.windows, now, resolve);
    return windows.length === 0
      ? []
      : [{ id: String(pool.driver), driver: pool.driver, windows, resetCredits }];
  });
  // Antigravity's two rows sit together at the end, after the providers it borrows models from.
  return [
    ...rows.filter((row) => row.driver !== "antigravity"),
    ...rows.filter((row) => row.driver === "antigravity"),
  ];
}

function formatReset(
  window: LimitPoolWindow,
  now: number,
  resolve: MessageResolver,
): string | null {
  const at = window.resets[0]?.at;
  if (at === undefined) {
    return null;
  }
  const remaining = at - now;
  if (remaining <= 0) {
    return resolve(msg({ context: "a usage limit resets now" })`now`);
  }
  return remaining >= DAY ? resetDateFormatter.format(at) : formatDuration(remaining, resolve);
}
