# Upstream Sync Decisions (22-12)

Base: `origin/main~1` (`a37773b577`), up from `710bcb938c`.

## 1. Upgrade composer reasoning grids and provider toggle to Claude Opus 5.6 / Sonnet 5.6

Upstream `#62362` added `claude-opus-5-6` and `claude-sonnet-5-6`, switched the default Claude model to `claude-opus-5-6`, and swapped 5.5 for 5.6 in the featured Claude list while leaving 5.5 with `"status": "current"`.

- **Decision:** Replaced `claude-opus-5-5` and `claude-sonnet-5-5` with `claude-opus-5-6` and `claude-sonnet-5-6` in `MODEL_VARIANTS`, `PROVIDER_TOGGLE_FALLBACKS`, and `NEON_CLAUDE_GRID_MODELS` (and updated the Labs description copy) rather than keeping both generations in the grids.
- **Why:** Keeping both `5-5` and `5-6` would render duplicate `Opus` and `Sonnet` rows in the compact grid because both remain `"current"` in `model-manifest.json`. Replacing them keeps the provider toggle and quick grids active for Claude's new default model while threads still pinned to 5.5 fall back to the full model picker.
- **Related pattern update:** Switched `getFastModeControl` in `ModelReasoningModal.tsx` to reuse upstream's `serviceTierSpeed` helper from `@t3tools/client-runtime/model-traits` (`#57554`).

## 2. Adopt editable-while-dictating and click-outside menu dismissal in the scheduled-task editor

Upstream `#56328` stopped covering and freezing the composer draft during dictation (floating the level pill instead and letting users keep typing via `allowDraftEdits: true`, `waitForDraft`, and `requestSelectionRange`), `#60530` stabilized `VoiceInputSetup` callbacks, and `#60534` added outside-pointer dismissal to `ComposerCommandMenu`.

- **Decision:** Updated `ScheduledTasksSettings.tsx` to match the main composer's editable-while-dictating flow (removing `ComposerDictationLevel` / `dictationCoversDraft`, wiring `allowDraftEdits`, `waitForDraft`, `requestSelectionRange`, and `menuOpen`, and wrapping `VoiceInputSetup` handlers in `useStableCallback`). Widened `ComposerCommandMenu`'s `composerFormRef` prop from `RefObject<HTMLFormElement | null>` to `RefObject<HTMLElement | null>` so `ModelMentionMenu` passes its anchor container directly without requiring a `<form>` wrapper.
- **Why:** Keeps the scheduled-task composer behavior aligned with the main chat composer and avoids duplicating click-outside dismissal logic.

## 3. Keep the Watching section out of shared `ThreadListSection`

Upstream `#61472` added `threadGroupPinnable` and `threadGroupPinTargets` in `packages/client-runtime`, typed against `ThreadListSection`.

- **Decision:** Narrowed out `"watching"` at the web call sites (`Sidebar.tsx` and `SidebarThreadGroup.tsx`) instead of adding `"watching"` to `ThreadListSection` in `packages/client-runtime`.
- **Why:** The Watching shelf is web-only and never contains grouped threads (`!thread.group`), so handling it locally avoids leaking a web-only section into mobile's shared types.

## 4. Place upstream's inline `Secure key` button between left controls and right actions

Upstream `#57906` added an inline `Secure key` / `Secure all` button in `ChatComposer`'s footer next to the attach button, outside `data-chat-composer-actions="right"`.

- **Decision:** Placed the button as a direct child of `data-chat-composer-footer` between the left-aligned `composerControls` container and the right-aligned attach + primary actions group.
- **Why:** Preserves our reworked footer order (model controls left, attach + send right) while keeping `data-chat-composer-actions="right"` width measurements unchanged, matching upstream's DOM boundary.
