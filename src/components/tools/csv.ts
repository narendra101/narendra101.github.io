export type CsvResult = { output: string; error: null } | { output: ""; error: string };

function csvCell(value: unknown): string {
  let text: string;
  if (value === null || value === undefined) text = "";
  else if (typeof value === "object") text = JSON.stringify(value);
  else text = String(value);
  return /[",\n\r]|^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function jsonToCsv(input: string): CsvResult {
  if (!input.trim()) return { output: "", error: null };
  let data: unknown;
  try {
    data = JSON.parse(input);
  } catch (err) {
    return { output: "", error: err instanceof Error ? err.message : "This is not valid JSON." };
  }

  let rows: Record<string, unknown>[];
  if (Array.isArray(data)) {
    if (data.length === 0) return { output: "", error: "The array is empty. Add at least one item." };
    rows = data.map((item) => (isPlainObject(item) ? item : { value: item }));
  } else if (isPlainObject(data)) {
    rows = [data];
  } else {
    return { output: "", error: "Use a JSON object or an array of objects." };
  }

  const headers: string[] = [];
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!headers.includes(key)) headers.push(key);
    }
  }
  if (headers.length === 0) return { output: "", error: "No keys found to use as columns." };

  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) lines.push(headers.map((key) => csvCell(row[key])).join(","));
  return { output: lines.join("\n") + "\n", error: null };
}

function detectDelimiter(text: string): string {
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  let inQuotes = false;
  for (const ch of text) {
    if (ch === '"') { inQuotes = !inQuotes; continue; }
    if (inQuotes) continue;
    if (ch === "\n" || ch === "\r") break;
    if (ch in counts) counts[ch]++;
  }
  let best = ",";
  for (const [delimiter, count] of Object.entries(counts)) {
    if (count > counts[best]) best = delimiter;
  }
  return best;
}

function parseCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
      continue;
    }
    if (ch === '"' && field === "") { inQuotes = true; continue; }
    if (ch === delimiter) { row.push(field); field = ""; continue; }
    if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }
    field += ch;
  }
  if (inQuotes) throw new Error("A quoted field has no closing quote.");
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

export function parseCsvText(input: string): { rows: string[][]; error: string | null } {
  if (!input.trim()) return { rows: [], error: null };
  try {
    const rows = parseCsv(input, detectDelimiter(input)).filter((row) => !(row.length === 1 && row[0].trim() === ""));
    return { rows, error: null };
  } catch (err) {
    return { rows: [], error: err instanceof Error ? err.message : "This is not valid CSV." };
  }
}

export function rowsToCsv(rows: string[][]): string {
  if (rows.length === 0) return "";
  return rows.map((row) => row.map(csvCell).join(",")).join("\n") + "\n";
}

export function csvToJson(input: string): CsvResult {
  if (!input.trim()) return { output: "", error: null };
  let rows: string[][];
  try {
    rows = parseCsv(input, detectDelimiter(input)).filter((row) => !(row.length === 1 && row[0].trim() === ""));
  } catch (err) {
    return { output: "", error: err instanceof Error ? err.message : "This is not valid CSV." };
  }
  if (rows.length === 0) return { output: "", error: "Add a header row first." };

  const seen: Record<string, number> = {};
  const headers = rows[0].map((raw, i) => {
    const base = raw.trim() || `column_${i + 1}`;
    seen[base] = (seen[base] ?? 0) + 1;
    return seen[base] === 1 ? base : `${base}_${seen[base]}`;
  });

  const items = rows.slice(1).map((row) => {
    const item: Record<string, string> = {};
    headers.forEach((header, i) => { item[header] = row[i] ?? ""; });
    return item;
  });

  return { output: JSON.stringify(items, null, 2), error: null };
}
