import { describe, expect, it } from "vite-plus/test";

import { resolveComposerControlsOwnership } from "./composerControlsOwnership";

const base = {
  matchesDefault: true,
  collapsed: false,
  measuredHiddenBlockCount: 0,
  permissionsShownInStrip: false,
};

describe("resolveComposerControlsOwnership", () => {
  it("lets the visible strip own permissions and composer.mode", () => {
    const result = resolveComposerControlsOwnership({
      ...base,
      matchesDefault: false,
      permissionsShownInStrip: true,
      measuredHiddenBlockCount: 1,
    });
    expect(result).toMatchObject({
      accessDisplay: "hidden",
      showModeBlock: false,
      pickerOwnsModeShortcut: false,
      overflowShowsPermissions: false,
    });
  });
  it("shows a labelled chip that owns composer.mode when the mode differs", () => {
    const result = resolveComposerControlsOwnership({ ...base, matchesDefault: false });
    expect(result).toMatchObject({
      accessDisplay: "label",
      showModeBlock: true,
      pickerOwnsModeShortcut: false,
    });
  });
});
