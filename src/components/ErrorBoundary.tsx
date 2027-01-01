import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** Short note shown above the error, for example "tool". */
  scope?: string;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Page error:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#080b0e] px-6 py-24 text-white">
          <div className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-white/[0.03] p-8">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-orange-200/70">Something broke</p>
            <h1 className="mb-3 text-2xl font-bold tracking-tight">This page hit an error.</h1>
            <p className="mb-5 text-sm leading-relaxed text-white/60">
              {this.props.scope === "tool"
                ? "This tool stopped with an error. The rest of the site still works."
                : "The page stopped with an error. Reload to try again."}
            </p>
            <p className="mb-5 break-words rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs text-rose-200">
              {this.state.error.message || "Unknown error"}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-full bg-orange-300 px-4 py-2 text-xs font-semibold text-[#101113] transition hover:bg-orange-200"
              >
                Reload
              </button>
              <a
                href="/tools"
                onClick={(event) => { event.preventDefault(); window.location.href = "/tools"; }}
                className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-white/75 transition hover:border-white/30 hover:text-white"
              >
                All tools
              </a>
              <a
                href="/"
                className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-white/75 transition hover:border-white/30 hover:text-white"
              >
                Go home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
