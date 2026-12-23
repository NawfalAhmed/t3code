import {
  AuthOrchestrationOperateScope,
  type EditorId,
  type EnvironmentId,
} from "@t3tools/contracts";
import { useGT, useMessages } from "gt-react";
import { ArrowUpRightIcon } from "lucide-react";
import { memo } from "react";

import { editorLabelForPlatform } from "../../editorLabels";
import { useRemoteOpenState } from "../../remoteOpen";
import { editorIconOptions } from "../editorIcons";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { announce } from "~/lib/announce";
import { useEnvironmentScope } from "~/state/session";
import { shellEnvironment } from "~/state/shell";
import { useAtomCommand } from "~/state/use-atom-command";

const QUICK_OPEN_EDITORS = [
  "file-manager",
  "sublime-text",
  "sublime-merge",
] as const satisfies ReadonlyArray<EditorId>;

/** One-click launchers that open the thread's folder in the file manager and Sublime apps. */
export const QuickOpenControls = memo(function QuickOpenControls({
  environmentId,
  availableEditors,
  cwd,
}: {
  environmentId: EnvironmentId;
  availableEditors: ReadonlyArray<EditorId>;
  cwd: string | null;
}) {
  const gt = useGT();
  const messages = useMessages();
  const openInEditor = useAtomCommand(shellEnvironment.openInEditor, "open in editor");
  const remote = useRemoteOpenState(environmentId);
  const canOperateHost = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  if (cwd === null || remote.mode !== "local-exec" || !canOperateHost) return null;

  const options = editorIconOptions(navigator.platform);
  const launchers = QUICK_OPEN_EDITORS.flatMap((editor) => {
    const option = options.find(({ value }) => value === editor);
    return option && availableEditors.includes(editor) ? [option] : [];
  });
  if (launchers.length === 0) return null;

  return (
    <div
      role="group"
      aria-label={gt`Open in editor`}
      data-quick-open-controls
      className="flex shrink-0 items-center [-webkit-app-region:no-drag]"
    >
      {launchers.map(({ Icon, value }) => {
        const label = editorLabelForPlatform(value, navigator.platform, messages);
        const actionLabel = gt`Open in ${{ editor: label }}`;
        return (
          <SharedTooltipTrigger
            key={value}
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={actionLabel}
                className="w-6 shrink-0 sm:w-6"
                onClick={() => {
                  void openInEditor({
                    environmentId,
                    input: { cwd, editor: value, position: {} },
                  }).then((result) => {
                    if (result._tag === "Success") announce(gt`Opened in ${{ editor: label }}`);
                  });
                }}
              />
            }
            label={actionLabel}
            side="bottom"
          >
            <span className="relative flex">
              <Icon aria-hidden="true" className="size-3.5" />
              <ArrowUpRightIcon
                aria-hidden="true"
                strokeWidth={2.5}
                className="absolute -top-1 -right-1 size-2 rounded-full bg-background text-muted-foreground"
              />
            </span>
          </SharedTooltipTrigger>
        );
      })}
    </div>
  );
});
