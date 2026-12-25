export type LookupMode = "dns" | "ip" | "whois";

export const DNS_TYPES = ["A", "AAAA", "MX", "TXT", "NS", "CNAME", "SOA"] as const;
export type DnsType = (typeof DNS_TYPES)[number];

export interface LookupRow {
  label: string;
  value: string;
}

export interface LookupOutcome {
  rows: LookupRow[];
  json: unknown;
  error: string | null;
  note: string | null;
}

const DNS_TYPE_NAMES: Record<number, string> = {
  1: "A",
  2: "NS",
  5: "CNAME",
  6: "SOA",
  12: "PTR",
  15: "MX",
  16: "TXT",
  28: "AAAA",
  33: "SRV",
  65: "HTTPS",
};

export function cleanHost(input: string): string {
  let text = input.trim().toLowerCase();
  text = text.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  text = (text.split("/")[0] ?? "").split("?")[0] ?? "";
  text = text.split("#")[0] ?? "";
  text = text.replace(/^www\./, "");
  return text.replace(/\.$/, "");
}

export function looksLikeIp(input: string): boolean {
  const text = input.trim();
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(text)) return true;
  return text.includes(":") && /^[0-9a-f:]+$/i.test(text);
}

async function fetchJson(url: string, timeoutMs = 12000): Promise<{ json: unknown; error: string | null }> {
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      return { json: null, error: `The lookup service answered with status ${response.status}.` };
    }
    const json: unknown = await response.json();
    return { json, error: null };
  } catch (err) {
    const timedOut = err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
    return {
      json: null,
      error: timedOut
        ? "The lookup service did not answer in time."
        : "The lookup service could not be reached. Check your connection and try again.",
    };
  }
}

function empty(error: string | null, note: string | null = null): LookupOutcome {
  return { rows: [], json: null, error, note };
}

export async function dnsLookup(host: string, type: DnsType): Promise<LookupOutcome> {
  const name = cleanHost(host);
  if (!name) return empty("Enter a domain name, like example.com.");
  if (looksLikeIp(name)) return empty("DNS mode needs a domain name, like example.com. Use IP mode for addresses.");
  const url = `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`;
  const { json, error } = await fetchJson(url);
  if (error) return empty(error);
  const data = json as {
    Status?: number;
    Answer?: { name?: string; type?: number; TTL?: number; data?: string }[];
  };
  if (typeof data.Status === "number" && data.Status !== 0) {
    if (data.Status === 3) return empty(`No records found for ${name}.`);
    return { rows: [], json, error: null, note: `The DNS server returned status ${data.Status} for this lookup.` };
  }
  const rows: LookupRow[] = (data.Answer ?? []).map((answer) => ({
    label: `${DNS_TYPE_NAMES[answer.type ?? 0] ?? `type ${answer.type ?? "?"}`} · TTL ${answer.TTL ?? "?"}s`,
    value: String(answer.data ?? ""),
  }));
  return {
    rows,
    json,
    error: null,
    note: rows.length === 0 ? `No ${type} records were found for ${name}.` : null,
  };
}

export async function ipLookup(input: string): Promise<LookupOutcome> {
  const target = input.trim();
  if (target && !looksLikeIp(target)) {
    return empty("Enter an IP address, like 8.8.8.8. Leave the box empty to look up your own IP.");
  }
  const url = target ? `https://ipinfo.io/${encodeURIComponent(target)}/json` : "https://ipinfo.io/json";
  const { json, error } = await fetchJson(url);
  if (error) return empty(error);
  const data = json as Record<string, unknown>;
  if (data.error || typeof data.bmsg === "string") {
    return empty(typeof data.bmsg === "string" ? data.bmsg : "The IP address was not found.");
  }
  if (!data.ip) return empty("The IP address was not found.");
  const value = (key: string) => {
    const item = data[key];
    return typeof item === "string" || typeof item === "number" ? String(item) : "";
  };
  const rows: LookupRow[] = [
    { label: "IP", value: value("ip") },
    { label: "Hostname", value: value("hostname") },
    { label: "City", value: value("city") },
    { label: "Region", value: value("region") },
    { label: "Country", value: value("country") },
    { label: "Postal code", value: value("postal") },
    { label: "Timezone", value: value("timezone") },
    { label: "Organization", value: value("org") },
    { label: "Coordinates", value: value("loc") },
  ].filter((row) => row.value.trim() !== "");
  return { rows, json, error: null, note: null };
}

function vcardName(entity: { vcardArray?: unknown[]; handle?: string }): string {
  const fields = Array.isArray(entity.vcardArray) && Array.isArray(entity.vcardArray[1])
    ? (entity.vcardArray[1] as unknown[][])
    : [];
  const fn = fields.find((field) => Array.isArray(field) && field[0] === "fn");
  return fn && fn.length > 3 ? String(fn[3]) : (entity.handle ?? "");
}

function dateOnly(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString().slice(0, 10);
}

export async function whoisLookup(input: string): Promise<LookupOutcome> {
  const host = cleanHost(input);
  if (!host) return empty("Enter a domain name, like example.com, or an IP address.");
  const isIp = looksLikeIp(host);
  const url = isIp
    ? `https://rdap.org/ip/${encodeURIComponent(host)}`
    : `https://rdap.org/domain/${encodeURIComponent(host)}`;
  const { json, error } = await fetchJson(url);
  if (error) return empty(error);
  const data = json as Record<string, unknown>;

  if (isIp) {
    const entities = Array.isArray(data.entities) ? (data.entities as { vcardArray?: unknown[]; handle?: string; roles?: string[] }[]) : [];
    const org = entities.map((entity) => vcardName(entity)).find((name) => name.length > 0) ?? "";
    const rows: LookupRow[] = [
      { label: "Network name", value: String(data.name ?? "") },
      { label: "Handle", value: String(data.handle ?? "") },
      { label: "Range", value: `${String(data.startAddress ?? "")} – ${String(data.endAddress ?? "")}`.trim() },
      { label: "Country", value: String(data.country ?? "") },
      { label: "Organization", value: org },
      { label: "Type", value: String(data.type ?? "") },
    ].filter((row) => row.value.trim() !== "");
    return { rows, json, error: null, note: null };
  }

  const status = Array.isArray(data.status) ? (data.status as string[]).join(", ") : "";
  const events = Array.isArray(data.events)
    ? (data.events as { eventAction?: string; eventDate?: string }[])
    : [];
  const nameservers = Array.isArray(data.nameservers)
    ? (data.nameservers as { ldhName?: string }[]).map((ns) => ns.ldhName).filter(Boolean).join(", ")
    : "";
  const entities = Array.isArray(data.entities)
    ? (data.entities as { vcardArray?: unknown[]; handle?: string; roles?: string[] }[])
    : [];
  const findRole = (role: string) =>
    entities
      .filter((entity) => Array.isArray(entity.roles) && entity.roles.includes(role))
      .map((entity) => vcardName(entity))
      .find((name) => name.length > 0) ?? "";

  const rows: LookupRow[] = [
    { label: "Domain", value: String(data.ldhName ?? host) },
    { label: "Status", value: status },
    { label: "Registrar", value: findRole("registrar") },
    { label: "Registrant", value: findRole("registrant") },
    ...events.map((event) => ({
      label: String(event.eventAction ?? "event").replace(/_/g, " "),
      value: event.eventDate ? dateOnly(event.eventDate) : "",
    })),
    { label: "Nameservers", value: nameservers },
    { label: "Handle", value: String(data.handle ?? "") },
  ].filter((row) => row.value.trim() !== "");
  return { rows, json, error: null, note: null };
}

export async function runLookup(mode: LookupMode, input: string, dnsType: DnsType): Promise<LookupOutcome> {
  if (mode === "dns") return dnsLookup(input, dnsType);
  if (mode === "ip") return ipLookup(input);
  return whoisLookup(input);
}
