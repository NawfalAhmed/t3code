# Upstream Sync Decisions (11-12)

Rebased personal commits onto `origin/main~1` (from merge-base `685b2416d7`).

## Key Decisions

### 1. Adopt upstream's voice composer overhaul (`#52979`, `#53176`) in `ChatComposer` and `ScheduledTasksSettings`

- Upstream replaced the footer-replacing recording pill (`dictationTakesFooter`, `ComposerSpeechButton`, `ComposerSpeechRecordingPill`) with an in-editor level row (`ComposerDictationLevel`), a floating level pill when dictating into existing text (`ComposerDictationLevelPill`), `ComposerSpeechControls`, `ComposerSpeechNotice`, and inline first-use setup.
- **Decision:** Removed `dictationTakesFooter` from the reworked `ChatComposer` footer while keeping model controls on the left and attach + joined mic/send on the right. Migrated `ScheduledTasksSettings`'s composer-style dialog to the same new voice API (`readsActivity: false`, `inlineSetup: true`, empty-draft waveform overlay, non-empty floating pill, and `ComposerFloatingNotice` + `ComposerSpeechControls`).

### 2. Preserve zero-token gate scripts (`#50365`) in the composer-style scheduled task dialog

- Upstream added an optional `Gate script` field above the `Enabled` switch in `ScheduledTasksSettings`, plus RTL text direction on the old `<Textarea>` (`#52692`).
- **Decision:** Kept upstream's `Gate script` field in the dialog body while keeping our `Enabled` switch in the dialog footer. Dropped the unused `markdownProseDirection` import because `ComposerPromptEditor` already handles RTL automatically via `ComposerTextDirectionExtension` and `dir="auto"`.

### 3. Adopt `usageLimitsShowUsed` (`#49835`) in Thread Details `UsageLimitsSummary`

- Upstream added the `usageLimitsShowUsed` client setting and `usageLimitDisplayPercent` helper so users can display percentage consumed instead of remaining across usage views.
- **Decision:** Updated `UsageLimitsSummary` to read `usageLimitsShowUsed` and format both visible percentages and screen-reader summaries (with locale translations) accordingly, while keeping low-quota warning/error color thresholds anchored to remaining percentage to match `ThreadDetailsUsage`.

### 4. Drop citation-comment popover fixes (`#52780`, `#52134`) in favor of quote cards

- Upstream fixed popover scroll visibility (`#52780`) and added cross-thread voice-draft persistence (`#52134`) for the inline citation comment editor.
- **Decision:** Dropped the citation-comment popover code and removed the now-unused citation voice-draft plumbing (`createComposerCitationVoiceDraft`, `citationVoiceDraft`, `committedQuestionVoiceDraftRef`, `HiddenThreadContext` read) in `ChatComposer` and `ComposerPromptEditorTiptap`, since composer citations render directly as quote cards without a comment popover. Preserved `#52134`'s pending-question voice-draft persistence and upstream's updated `docs/user/voice-input.md` copy (`#53482`).

### 5. Extend `Working` fade (`#51706`) and thread-group outlines (`#51687`, `#52187`, `#52079`) to `Watching`

- Upstream switched rows entering/leaving `Working` from sliding to fading (`Sidebar.motion.ts`), added `target.stays` for pinned-group drops (`Sidebar.logic.ts`), and scoped collapsed thread-group outlines per section.
- **Decision:** Extended `Sidebar.motion.ts`'s fade transition to `watching` alongside `working`, added `watching` to `useSidebarOutlines` in `Sidebar.tsx`, excluded `watching` from `dragScrollRef`, and kept `target.stays` alongside `activeSection === "watching"` in `Sidebar.logic.ts`.
