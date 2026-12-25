import { useState } from "react";
import { GoogleGenAI } from "@google/genai";
import { Send, Sparkles, Trash2 } from "lucide-react";
import { ActionButton, CopyButton, CopyIconButton, OptionButton, OutputPanel, PaneHeader, accentOf, footerClass } from "./ToolControls";

type Mode = "chat" | "summarize";

interface ChatMessage {
  role: "user" | "model";
  text: string;
}

const MODEL = "gemini-2.5-flash";

function aiErrorText(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err ?? "");
  const lower = message.toLowerCase();
  if (lower.includes("api key") || lower.includes("api_key") || lower.includes("unauthenticated") || lower.includes("permission")) {
    return "The API key was refused. Check that the key is correct and active.";
  }
  if (lower.includes("quota") || lower.includes("rate") || lower.includes("429")) {
    return "The AI service is busy or the key reached its limit. Wait a moment and try again.";
  }
  if (lower.includes("network") || lower.includes("fetch") || lower.includes("failed to fetch")) {
    return "The AI service could not be reached. Check your connection and try again.";
  }
  return message || "The request to the AI service failed. Try again.";
}

export function AiTools({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [mode, setMode] = useState<Mode>("chat");
  const [apiKey, setApiKey] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [longText, setLongText] = useState("");
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveKey = apiKey.trim();

  const clearMode = () => {
    setError(null);
    if (mode === "chat") {
      setMessages([]);
      setInput("");
    } else {
      setSummary("");
      setLongText("");
    }
  };

  const sendChat = async () => {
    setError(null);
    const prompt = input.trim();
    if (!prompt || busy) return;
    if (!effectiveKey) {
      setError("Add a Gemini API key first. The key stays in this tab only.");
      return;
    }
    const nextMessages: ChatMessage[] = [...messages, { role: "user", text: prompt }];
    setMessages(nextMessages);
    setInput("");
    setBusy(true);
    try {
      const ai = new GoogleGenAI({ apiKey: effectiveKey });
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: nextMessages.map((message) => ({
          role: message.role,
          parts: [{ text: message.text }],
        })),
        config: {
          systemInstruction:
            "You are a concise, helpful developer assistant inside a browser tool. Use plain English and short sentences. Keep answers short unless the user asks for detail.",
        },
      });
      const text = response.text?.trim();
      setMessages([...nextMessages, { role: "model", text: text || "(The model returned no text.)" }]);
    } catch (err) {
      setMessages(nextMessages);
      setError(aiErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  const summarize = async () => {
    setError(null);
    const text = longText.trim();
    if (!text || busy) return;
    if (!effectiveKey) {
      setError("Add a Gemini API key first. The key stays in this tab only.");
      return;
    }
    setBusy(true);
    setSummary("");
    try {
      const ai = new GoogleGenAI({ apiKey: effectiveKey });
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Summarize the text below in plain English. Give the main points as short bullets, then one sentence as a conclusion. Do not add facts that are not in the text.\n\n---\n${text}`,
      });
      setSummary(response.text?.trim() || "(The model returned no text.)");
    } catch (err) {
      setError(aiErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  const transcript = messages.map((message) => `${message.role === "user" ? "You" : "AI"}: ${message.text}`).join("\n\n");
  const copyText = mode === "chat" ? transcript : summary;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "chat"} accent={accent} onClick={() => { setMode("chat"); setError(null); }}>Chat</OptionButton>
        <OptionButton active={mode === "summarize"} accent={accent} onClick={() => { setMode("summarize"); setError(null); }}>Summarize</OptionButton>
        <ActionButton onClick={clearMode} disabled={mode === "chat" ? messages.length === 0 && !input : !summary && !longText}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={copyText} label={mode === "chat" ? "Copy chat" : "Copy summary"} className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Key and prompt">
            <CopyIconButton text={mode === "chat" ? input : longText} title="Copy prompt" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            <label className="block">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Gemini API key</span>
              <input
                type="password"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                spellCheck={false}
                autoComplete="off"
                aria-label="Gemini API key"
                placeholder="Paste your Gemini API key"
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
              />
              <span className="mt-2 block text-[11px] leading-relaxed text-white/40">
                Get a key from Google AI Studio (aistudio.google.com/apikey). The key stays in this tab and is not saved.
              </span>
            </label>

            {mode === "chat" ? (
              <div className="mt-4">
                <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Your message</span>
                <textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                      event.preventDefault();
                      void sendChat();
                    }
                  }}
                  spellCheck={false}
                  aria-label="Chat message"
                  placeholder="Ask a question about code, text or ideas…"
                  className="h-28 w-full resize-y rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
                />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <ActionButton onClick={() => { void sendChat(); }} disabled={busy || !input.trim()} title="Send (Ctrl+Enter)">
                    <Send className="h-3.5 w-3.5" /> {busy ? "Thinking…" : "Send"}
                  </ActionButton>
                  <span className="font-mono text-[10px] uppercase tracking-[.14em] text-white/35">Ctrl+Enter sends</span>
                </div>
              </div>
            ) : (
              <div className="mt-4">
                <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Text to summarize</span>
                <textarea
                  value={longText}
                  onChange={(event) => setLongText(event.target.value)}
                  spellCheck={false}
                  aria-label="Text to summarize"
                  placeholder="Paste an article, notes or a long message…"
                  className="h-28 w-full resize-y rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
                />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <ActionButton onClick={() => { void summarize(); }} disabled={busy || !longText.trim()} title="Summarize the text">
                    <Sparkles className="h-3.5 w-3.5" /> {busy ? "Thinking…" : "Summarize"}
                  </ActionButton>
                  <span className="font-mono text-[10px] uppercase tracking-[.14em] text-white/35">{longText.trim().length.toLocaleString()} characters</span>
                </div>
              </div>
            )}
            {error && <p className="mt-3 text-xs leading-relaxed text-rose-300">{error}</p>}
            <p className="mt-4 text-xs leading-relaxed text-white/40">
              Your text goes from your browser to Google Gemini with model {MODEL}. It is not sent anywhere else.
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label={mode === "chat" ? "Conversation" : "Summary"}>
            <CopyIconButton text={copyText} title={mode === "chat" ? "Copy conversation" : "Copy summary"} />
          </PaneHeader>
          {mode === "chat" ? (
            <div className="flex h-72 flex-col gap-3 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              {messages.length === 0 ? (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs text-white/25">The conversation appears here.</p>
                </div>
              ) : (
                messages.map((message, index) => (
                  <div
                    key={index}
                    className={
                      message.role === "user"
                        ? "ml-auto max-w-[88%] whitespace-pre-wrap break-words rounded-xl bg-white/[0.07] px-4 py-2.5 text-sm leading-relaxed text-white/85"
                        : "max-w-[92%] whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm leading-relaxed text-white/85"
                    }
                  >
                    <p className="mb-1 font-mono text-[10px] uppercase tracking-[.16em] text-white/35">{message.role === "user" ? "You" : "Gemini"}</p>
                    {message.text}
                  </div>
                ))
              )}
            </div>
          ) : (
            <OutputPanel height="h-72 md:h-96">{summary || "Press Summarize to see the short version here."}</OutputPanel>
          )}
        </div>
      </div>

      <p className={footerClass}>Needs internet and your own Gemini API key · The key stays in this tab only</p>
    </div>
  );
}
