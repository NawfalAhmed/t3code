# Upstream sync, 9 Dec 2026

Rebased the personal branch from `337735ac26` onto upstream `685b2416d7`.

## Dropped: "name the local machine in T3 Code"

Upstream shipped the same feature in #49799. You can rename an environment from **Settings → Environments → Rename…**, with `t3 environment name`, or with `environmentName` in settings. The new name shows up live on every device. T3 Connect discovery also shows the host's current name, so our **Publish name** relink is no longer needed. We took upstream's version and dropped our `machineName` setting, along with its desktop-only server guard and its `useCloudLinkController` relink path.

## Citations: kept the quote card, dropped upstream's comment work

Upstream kept building on citation comments (#51578, #50206, #50319). We still remove the comment editor and show a composer citation as the sent-message quote card. We also kept upstream's changes that don't depend on comments:

- **Cite** stays in place, and a selection can start a side chat (#50871).
- **Read from here** (read aloud) still works. The selection toolbar now keeps only the selection `range` it needs, not the old comment `sourceAnchor`.
- Cited quotes leave out code block labels (#51713).

## Watching section on upstream's thread-list partition

Upstream moved sidebar partitioning into `client-runtime` (`partitionThreadList`, `deriveThreadListShelves`) and added thread groups. We left `client-runtime` and mobile unchanged. In `Sidebar.tsx`, the web sidebar now takes the passive GitHub PR watches out of `partition.activeThreads` and `partition.workingThreads` using `resolveSidebarInboxSection`. Grouped threads stay in their group, following upstream's rule for Working. `SidebarSection` is now `ThreadListSection | "watching"`.

## Composer menu keys

Upstream changed the composer menu so Cmd/Ctrl+Enter sends instead of picking the highlighted item (#51427). Alt+Arrow also no longer moves the highlight. Our shared `handleComposerMenuKey` (used by the composer and by the scheduled-task model mentions) now takes the event modifiers and follows the same rule.

## Tests

Upstream deleted about 21k low-value tests (#49319). Where a conflict involved those tests, we kept upstream's deletions and re-added only the tests that cover our own features.
