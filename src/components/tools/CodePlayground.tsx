import { useState } from "react";
import { Play, Sparkles, Trash2 } from "lucide-react";
import { ActionButton, CopyButton, CopyIconButton, OptionButton, PaneHeader, accentOf, footerClass } from "./ToolControls";

type Tab = "html" | "css" | "js";

const SAMPLE = {
  html: `<div class="card">
  <h1>Hello!</h1>
  <p>Edit the code, then press Run.</p>
  <button id="count-btn">Click me</button>
  <p id="output">Clicks: 0</p>
</div>`,
  css: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: #0f172a;
  color: #f8fafc;
}
.card {
  padding: 2rem 2.5rem;
  border-radius: 1rem;
  background: #1e293b;
  text-align: center;
}
h1 { margin: 0 0 .5rem; color: #ffad6c; }
button {
  padding: .6rem 1.2rem;
  border: 0;
  border-radius: 999px;
  background: #f97316;
  color: #101113;
  font-weight: 700;
  cursor: pointer;
}`,
  js: `let clicks = 0;
const button = document.getElementById("count-btn");
const output = document.getElementById("output");
button.addEventListener("click", () => {
  clicks += 1;
  output.textContent = "Clicks: " + clicks;
});`,
};

function buildDoc(html: string, css: string, js: string): string {
  const safeJs = js.replace(/<\/script/gi, "<\\/script");
  return [
    "<!doctype html>",
    "<html>",
    "<head>",
    '<meta charset="utf-8">',
    "<style>",
    css,
    "</style>",
    "</head>",
    "<body>",
    html,
    "<script>",
    safeJs,
    "<" + "/script>",
    "</body>",
    "</html>",
  ].join("\n");
}

export function CodePlayground({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [tab, setTab] = useState<Tab>("html");
  const [html, setHtml] = useState(SAMPLE.html);
  const [css, setCss] = useState(SAMPLE.css);
  const [js, setJs] = useState(SAMPLE.js);
  const [doc, setDoc] = useState(() => buildDoc(SAMPLE.html, SAMPLE.css, SAMPLE.js));

  const values: Record<Tab, string> = { html, css, js };
  const setters: Record<Tab, (value: string) => void> = { html: setHtml, css: setCss, js: setJs };

  const run = () => setDoc(buildDoc(html, css, js));
  const useSample = () => {
    setHtml(SAMPLE.html);
    setCss(SAMPLE.css);
    setJs(SAMPLE.js);
    setDoc(buildDoc(SAMPLE.html, SAMPLE.css, SAMPLE.js));
  };
  const clear = () => {
    if (tab === "html") setHtml("");
    if (tab === "css") setCss("");
    if (tab === "js") setJs("");
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={run} title="Run the code in the preview">
          <Play className="h-3.5 w-3.5" /> Run
        </ActionButton>
        <ActionButton onClick={useSample}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={clear} disabled={!values[tab]}>
          <Trash2 className="h-3.5 w-3.5" /> Clear {tab.toUpperCase()}
        </ActionButton>
        <CopyButton text={buildDoc(html, css, js)} label="Copy HTML file" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label={`Code · ${tab.toUpperCase()}`}>
            <CopyIconButton text={values[tab]} title={`Copy ${tab.toUpperCase()}`} />
          </PaneHeader>
          <div className="mb-2 flex flex-wrap gap-2">
            {(["html", "css", "js"] as Tab[]).map((value) => (
              <OptionButton key={value} active={tab === value} accent={accent} onClick={() => setTab(value)}>
                {value.toUpperCase()}
              </OptionButton>
            ))}
          </div>
          <textarea
            value={values[tab]}
            onChange={(event) => setters[tab](event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();
                run();
              }
            }}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label={`${tab.toUpperCase()} code`}
            placeholder={tab === "html" ? "<h1>Hello</h1>" : tab === "css" ? "body { color: red; }" : 'console.log("Hi");'}
            className="h-56 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25 md:h-72"
          />
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[.14em] text-white/35">
            Press Ctrl+Enter or Run to update the preview · Use the browser console in the preview for logs
          </p>
        </div>

        <div>
          <PaneHeader label="Preview">
            <CopyIconButton text={doc} title="Copy full HTML" />
          </PaneHeader>
          <iframe
            title="Code preview"
            srcDoc={doc}
            sandbox="allow-scripts allow-modals"
            className="h-[22rem] w-full rounded-xl border border-white/10 bg-white md:h-[26.5rem]"
          />
        </div>
      </div>

      <p className={footerClass}>Code runs in a sandbox · It cannot access your page or data</p>
    </div>
  );
}
