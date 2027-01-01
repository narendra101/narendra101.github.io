export interface TimeFields {
  seconds: string;
  millis: string;
  utc: string;
  local: string;
  iso: string;
  relative: string;
}

export interface TimeResult extends TimeFields {
  error: string | null;
}

export function parseTimeInput(raw: string): { date: Date | null; error: string | null } {
  const text = raw.trim();
  if (!text) return { date: null, error: null };
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    const value = Number(text);
    if (!Number.isFinite(value)) return { date: null, error: "Use a valid number." };
    const ms = Math.abs(value) < 1e11 ? value * 1000 : value;
    const date = new Date(ms);
    if (Number.isNaN(date.getTime())) return { date: null, error: "This number is out of range for a date." };
    return { date, error: null };
  }
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) {
    return { date: null, error: "This is not a Unix time or a date. Try 1700000000 or 2026-12-24." };
  }
  return { date, error: null };
}

export function describeTime(date: Date, now: Date = new Date()): TimeFields {
  const diff = date.getTime() - now.getTime();
  const abs = Math.abs(diff);
  const units: [number, string][] = [
    [31557600000, "year"],
    [2629800000, "month"],
    [604800000, "week"],
    [86400000, "day"],
    [3600000, "hour"],
    [60000, "minute"],
    [1000, "second"],
  ];
  let relative = "now";
  if (abs >= 1000) {
    for (const [size, name] of units) {
      if (abs >= size) {
        const count = Math.round(abs / size);
        const label = `${count} ${name}${count === 1 ? "" : "s"}`;
        relative = diff > 0 ? `in ${label}` : `${label} ago`;
        break;
      }
    }
  }
  return {
    seconds: String(Math.floor(date.getTime() / 1000)),
    millis: String(date.getTime()),
    utc: date.toISOString().replace("T", " ").slice(0, 19) + " UTC",
    local: date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" }),
    iso: date.toISOString(),
    relative,
  };
}

export function convertTime(raw: string, now: Date = new Date()): TimeResult {
  const empty: TimeResult = { seconds: "", millis: "", utc: "", local: "", iso: "", relative: "", error: null };
  const parsed = parseTimeInput(raw);
  if (parsed.error) return { ...empty, error: parsed.error };
  if (!parsed.date) return empty;
  return { ...describeTime(parsed.date, now), error: null };
}
