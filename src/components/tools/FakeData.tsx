import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { FAKE_FIELDS, makeRows } from "./fakeDataBank";
import { rowsToCsv } from "./csv";
import { ActionButton, CopyButton, CopyIconButton, OutputPanel, PaneHeader, footerClass } from "./ToolControls";

type Format = "table" | "json" | "csv";

const COUNTS = [5, 10, 25];
const DEFAULT_FIELDS = ["name", "email", "phone", "company"];

const miniToggle = (active: boolean) =>
  "rounded-full border px-3 py-2 text-xs font-semibold transition " +
  (active ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white");

export function FakeData() {
  const [count, setCount] = useState(5);
  const [fields, setFields] = useState<string[]>(DEFAULT_FIELDS);
  const [format, setFormat] = useState<Format>("table");
  const [round, setRound] = useState(0);

  const selected = useMemo(
    () => FAKE_FIELDS.filter((field) => fields.includes(field.key)),
    [fields],
  );

  const rows = useMemo(() => {
    void round;
    if (selected.length === 0) return [];
    return makeRows(count, selected.map((field) => field.key));
  }, [count, selected, round]);

  const jsonText = useMemo(() => JSON.stringify(rows, null, 2), [rows]);
  const csvText = useMemo(() => {
    if (selected.length === 0) return "";
    const header = selected.map((field) => field.label);
    const body = rows.map((row) => selected.map((field) => row[field.key] ?? ""));
    return rowsToCsv([header, ...body]);
  }, [rows, selected]);
  const copyText = format === "json" ? jsonText : csvText;
  const settings = `Count: ${count}\nFormat: ${format}\nFields: ${selected.map((field) => field.label).join(", ") || "none"}`;

  const toggleField = (key: string) => {
    setFields((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[.14em] text-white/35">Rows</span>
        {COUNTS.map((value) => (
          <button key={value} type="button" onClick={() => setCount(value)} aria-pressed={count === value} className={miniToggle(count === value)}>
            {value}
          </button>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <span className="font-mono text-[10px] uppercase tracking-[.14em] text-white/35">Format</span>
        {(["table", "json", "csv"] as Format[]).map((value) => (
          <button key={value} type="button" onClick={() => setFormat(value)} aria-pressed={format === value} className={miniToggle(format === value)}>
            {value === "table" ? "Table" : value.toUpperCase()}
          </button>
        ))}
        <ActionButton onClick={() => setRound((value) => value + 1)} className="ml-auto">
          <RefreshCw className="h-3.5 w-3.5" /> New data
        </ActionButton>
        <CopyButton text={copyText} label={format === "json" ? "Copy JSON" : "Copy CSV"} />
      </div>

      <div className="grid gap-4 md:grid-cols-[.38fr_.62fr]">
        <div>
          <PaneHeader label="Fields">
            <CopyIconButton text={settings} title="Copy settings" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            <div className="grid gap-2">
              {FAKE_FIELDS.map((field) => {
                const active = fields.includes(field.key);
                return (
                  <button
                    key={field.key}
                    type="button"
                    onClick={() => toggleField(field.key)}
                    aria-pressed={active}
                    className={"flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition " + (active ? "border-orange-200/50 bg-orange-200/10 text-orange-100" : "border-white/10 text-white/55 hover:border-white/25 hover:text-white")}
                  >
                    <span>{field.label}</span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-white/35">{active ? "On" : "Off"}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-white/40">
              Fake names, emails and addresses for tests and mockups. Do not use them as real contacts.
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label={`Fake data · ${count} ${count === 1 ? "row" : "rows"}`}>
            <CopyIconButton text={copyText} title="Copy data" />
          </PaneHeader>

          {selected.length === 0 ? (
            <div className="flex h-72 items-start rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              <p className="font-mono text-xs text-white/35">Pick at least one field to make data.</p>
            </div>
          ) : format === "table" ? (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 md:h-96">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr>
                    {selected.map((field) => (
                      <th key={field.key} className="sticky top-0 border-b border-white/10 bg-[#0d1012] px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider text-white/45">
                        {field.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={index} className="border-b border-white/[.06] last:border-b-0">
                      {selected.map((field) => (
                        <td key={field.key} className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-white/80">
                          {row[field.key]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <OutputPanel>{format === "json" ? jsonText : csvText}</OutputPanel>
          )}
        </div>
      </div>

      <p className={footerClass}>
        {rows.length} {rows.length === 1 ? "row" : "rows"} · Random values from your browser · Copy in Table mode copies CSV
      </p>
    </div>
  );
}
