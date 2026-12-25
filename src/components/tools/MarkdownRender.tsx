import { useMemo, useRef, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { MarkdownPreview } from "./markdown";
import { ActionButton, CopyButton, CopyIconButton, PaneHeader, accentOf, footerClass, textareaClass } from "./ToolControls";

const SAMPLE = `# Narendra's tools

Markdown renders **live** in your browser. No uploads, no accounts.

## What it supports

- Headings, lists and quotes
- **Bold**, *italic* and \`inline code\`
- [Links](https://example.com) and code blocks

> Small tools, fast pages.

\`\`\`js
const tool = "markdown-render";
console.log(tool);
\`\`\`

1. Write Markdown on the left
2. Read the preview on the right
`;

export function MarkdownRender({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [input, setInput] = useState("");
  const previewRef = useRef<HTMLDivElement>(null);
  const bytes = useMemo(() => new TextEncoder().encode(input).length, [input]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => setInput(SAMPLE)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={input} label="Copy Markdown" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Markdown input">
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            aria-label="Markdown input"
            placeholder={"# Hello\n\nWrite **Markdown** here."}
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label="Preview">
            <CopyIconButton getText={() => previewRef.current?.textContent ?? ""} title="Copy preview text" />
          </PaneHeader>
          <div
            ref={previewRef}
            tabIndex={0}
            className="h-72 cursor-text select-text overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 text-sm outline-none transition focus:border-white/25 md:h-96"
          >
            <MarkdownPreview source={input} />
          </div>
        </div>
      </div>

      <p className={footerClass}>
        {bytes.toLocaleString()} {bytes === 1 ? "byte" : "bytes"} in · Raw HTML in Markdown is shown as text · Runs in your browser
      </p>
    </div>
  );
}
