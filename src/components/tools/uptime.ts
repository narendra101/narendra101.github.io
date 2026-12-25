export interface CheckResult {
  ok: boolean;
  status: number | null;
  ms: number;
  error: string | null;
  at: number;
}

export function normalizeUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
    return url.href;
  } catch {
    return null;
  }
}

function isTimeout(err: unknown): boolean {
  return err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
}

export async function checkUrl(url: string, timeoutMs = 8000): Promise<CheckResult> {
  const at = Date.now();
  const start = performance.now();
  try {
    const response = await fetch(url, {
      mode: "cors",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return {
      ok: response.ok,
      status: response.status,
      ms: Math.round(performance.now() - start),
      error: response.ok ? null : `The site answered with status ${response.status}.`,
      at,
    };
  } catch (err) {
    const elapsed = Math.round(performance.now() - start);
    if (isTimeout(err)) {
      return { ok: false, status: null, ms: elapsed, error: `No answer within ${Math.round(timeoutMs / 1000)} seconds.`, at };
    }
    try {
      await fetch(url, {
        mode: "no-cors",
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
      return { ok: true, status: null, ms: Math.round(performance.now() - start), error: null, at };
    } catch (err2) {
      const timedOut = isTimeout(err2);
      return {
        ok: false,
        status: null,
        ms: Math.round(performance.now() - start),
        error: timedOut ? `No answer within ${Math.round(timeoutMs / 1000)} seconds.` : "The site did not answer. It may be down, or the URL may be wrong.",
        at,
      };
    }
  }
}

export function uptimePercent(history: CheckResult[]): number | null {
  if (history.length === 0) return null;
  return Math.round((history.filter((item) => item.ok).length / history.length) * 100);
}
