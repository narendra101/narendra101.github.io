import { useRef, useState } from "react";
import initSqlJs from "sql.js";
import type { SqlJsStatic } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { Play, Sparkles, Trash2 } from "lucide-react";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, PaneHeader, footerClass } from "./ToolControls";

const DEFAULT_SCHEMA = `CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  plan TEXT DEFAULT 'free',
  joined TEXT
);

INSERT INTO users (name, email, plan, joined) VALUES
  ('Ada Lovelace', 'ada@example.com', 'pro', '2025-01-12'),
  ('Alan Turing', 'alan@example.com', 'free', '2025-03-04'),
  ('Grace Hopper', 'grace@example.com', 'team', '2025-05-21'),
  ('Linus Torvalds', 'linus@example.com', 'free', '2025-07-08');

CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  total REAL,
  placed TEXT
);

INSERT INTO orders (user_id, total, placed) VALUES
  (1, 49.00, '2026-01-05'),
  (1, 12.50, '2026-02-11'),
  (3, 99.00, '2026-02-20'),
  (2, 7.25, '2026-03-02');`;

const DEFAULT_QUERY = `SELECT u.name, u.plan, COUNT(o.id) AS orders,
       COALESCE(SUM(o.total), 0) AS spent
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
GROUP BY u.id
ORDER BY spent DESC;`;

const MAX_DISPLAY_ROWS = 200;

interface SqlResult {
  columns: string[];
  rows: unknown[][];
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(columns: string[], rows: unknown[][]): string {
  return [columns.map(csvCell).join(","), ...rows.map((row) => row.map(csvCell).join(","))].join("\n");
}

function toJson(columns: string[], rows: unknown[][]): string {
  return JSON.stringify(rows.map((row) => Object.fromEntries(columns.map((column, index) => [column, row[index]]))), null, 2);
}

export function SqlPlayground() {
  const [schema, setSchema] = useState(DEFAULT_SCHEMA);
  const [query, setQuery] = useState(DEFAULT_QUERY);
  const [result, setResult] = useState<SqlResult | null>(null);
  const [message, setMessage] = useState("");
  const [tables, setTables] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sqlRef = useRef<Promise<SqlJsStatic> | null>(null);

  const getSql = (): Promise<SqlJsStatic> => {
    if (!sqlRef.current) sqlRef.current = initSqlJs({ locateFile: () => wasmUrl });
    return sqlRef.current;
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const SQL = await getSql();
      const db = new SQL.Database();
      try {
        if (schema.trim()) db.run(schema);
        const names = db
          .exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")[0]
          ?.values.map((row) => String(row[0])) ?? [];
        setTables(names);
        const text = query.trim();
        if (!text) {
          setResult(null);
          setMessage("Schema loaded. Type a query and press Run.");
          return;
        }
        const start = performance.now();
        const outputs = db.exec(text);
        const ms = Math.max(1, Math.round(performance.now() - start));
        if (outputs.length === 0) {
          setResult(null);
          setMessage(`Statement ran. Rows changed: ${db.getRowsModified()}.`);
        } else {
          const last = outputs[outputs.length - 1];
          setResult({ columns: last.columns, rows: last.values });
          setMessage(`${last.values.length} row${last.values.length === 1 ? "" : "s"} · ${ms} ms`);
        }
      } finally {
        db.close();
      }
    } catch (err) {
      setResult(null);
      setMessage("");
      setError(err instanceof Error ? err.message : "The SQL could not run. Check the syntax.");
    } finally {
      setBusy(false);
    }
  };

  const useSample = () => {
    setSchema(DEFAULT_SCHEMA);
    setQuery(DEFAULT_QUERY);
    setError(null);
    setResult(null);
    setMessage("");
  };

  const shownRows = result ? result.rows.slice(0, MAX_DISPLAY_ROWS) : [];
  const csv = result ? toCsv(result.columns, shownRows) : "";
  const json = result ? toJson(result.columns, shownRows) : "";
  const leftText = `-- Schema and data\n${schema}\n\n-- Query\n${query}`;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => { void run(); }} disabled={busy} title="Run the schema and the query">
          <Play className="h-3.5 w-3.5" /> {busy ? "Running…" : "Run"}
        </ActionButton>
        <ActionButton onClick={useSample}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => { setQuery(""); setResult(null); setMessage(""); setError(null); }} disabled={!query && !result && !error}>
          <Trash2 className="h-3.5 w-3.5" /> Clear query
        </ActionButton>
        <CopyButton text={csv} label="Copy CSV" className="ml-auto" />
        <CopyButton text={json} label="Copy JSON" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="SQLite database and query">
            <CopyIconButton text={leftText} title="Copy SQL" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            <label className="block">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Schema and data</span>
              <textarea
                value={schema}
                onChange={(event) => setSchema(event.target.value)}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label="Schema and data"
                className="h-32 w-full resize-y rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-xs leading-relaxed text-white/85 outline-none transition focus:border-white/25"
              />
            </label>
            <label className="mt-4 block">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Query (Ctrl+Enter to run)</span>
              <textarea
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                    event.preventDefault();
                    void run();
                  }
                }}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label="SQL query"
                className="h-40 w-full resize-y rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-xs leading-relaxed text-white/85 outline-none transition focus:border-white/25"
              />
            </label>
            {tables.length > 0 && (
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[.14em] text-white/40">
                Tables: {tables.join(", ")}
              </p>
            )}
            <p className="mt-3 text-xs leading-relaxed text-white/40">
              The database is built in memory on each run. Nothing is saved or sent to a server.
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label="Result">
            <CopyIconButton text={csv || json} title="Copy result as CSV" />
          </PaneHeader>
          {error ? (
            <div className="h-72 md:h-96">
              <ErrorPanel message={error} height="h-full" />
            </div>
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              {message && (
                <p className="mb-3 font-mono text-[10px] uppercase tracking-[.14em] text-white/45">{message}</p>
              )}
              {!result ? (
                <div className="flex h-4/5 items-center justify-center">
                  <p className="font-mono text-xs text-white/25">Press Run to see the rows.</p>
                </div>
              ) : (
                <>
                  <div className="overflow-auto rounded-lg border border-white/10">
                    <table className="w-full border-collapse text-left font-mono text-[11px]">
                      <thead>
                        <tr className="bg-white/[0.04]">
                          {result.columns.map((column) => (
                            <th key={column} className="border-b border-white/10 px-3 py-2 font-semibold uppercase tracking-wider text-white/55">
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {shownRows.map((row, rowIndex) => (
                          <tr key={rowIndex} className="border-b border-white/[.06] last:border-0">
                            {row.map((cell, cellIndex) => (
                              <td key={cellIndex} className="whitespace-pre-wrap break-words px-3 py-2 text-white/80">
                                {cell === null || cell === undefined ? <span className="text-white/25">NULL</span> : String(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {result.rows.length > MAX_DISPLAY_ROWS && (
                    <p className="mt-3 font-mono text-[10px] uppercase tracking-[.14em] text-amber-300">
                      Showing the first {MAX_DISPLAY_ROWS} of {result.rows.length} rows. Copy CSV gets the shown rows.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>SQLite runs in your browser with WebAssembly · Nothing is uploaded</p>
    </div>
  );
}
