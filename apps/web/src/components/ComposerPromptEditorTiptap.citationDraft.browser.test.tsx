import { EnvironmentId, MessageId, ThreadId } from "@t3tools/contracts";
import { serializeAssistantCitation } from "@t3tools/shared/assistantCitations";
import { createRef, useState } from "react";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { act, render } from "../../test/render";
import {
  ComposerPromptEditorTiptap as ComposerPromptEditor,
  type ComposerPromptEditorHandle,
} from "./ComposerPromptEditorTiptap";

const citation = {
  version: 1 as const,
  environmentId: EnvironmentId.make("environment"),
  threadId: ThreadId.make("thread"),
  messageId: MessageId.make("source"),
  text: "hello",
  start: 0,
  end: 5,
  prefix: "",
  suffix: "",
};
const promptBefore = `See ${serializeAssistantCitation(citation)} `;

function Composer({
  editorRef,
}: {
  editorRef: React.RefObject<ComposerPromptEditorHandle | null>;
}) {
  const [prompt, setPrompt] = useState(promptBefore);
  return (
    <>
      <output data-prompt={prompt} />
      <ComposerPromptEditor
        editorRef={editorRef}
        value={prompt}
        cursor={0}
        contextRecords={new Map()}
        skills={[]}
        disabled={false}
        placeholder=""
        onChange={setPrompt}
        onPaste={() => {}}
      />
    </>
  );
}

it("keeps the citation when typing after its link opens the cited text", async () => {
  const editorRef = createRef<ComposerPromptEditorHandle>();
  await using screen = await render(<Composer editorRef={editorRef} />);

  await act(async () => editorRef.current?.focusAtEnd());
  const link = page.getByRole("link", { name: "Go to quoted response: hello" });
  await link.click();
  await userEvent.keyboard("x");

  await expect.element(link).toHaveFocus();
  expect(screen.container.querySelector("output")?.dataset.prompt).toBe(promptBefore);
  await vi.waitFor(() =>
    expect(screen.router?.state.location.pathname).toBe("/environment/thread"),
  );
});

it("removes the quote and leaves the surrounding draft text", async () => {
  const editorRef = createRef<ComposerPromptEditorHandle>();
  await using screen = await render(<Composer editorRef={editorRef} />);

  await page.getByRole("button", { name: "Remove citation" }).click();

  await expect
    .element(page.getByRole("link", { name: "Go to quoted response: hello" }))
    .not.toBeInTheDocument();
  await expect.element(screen.getByRole("status")).toHaveAttribute("data-prompt", "See ");
});
