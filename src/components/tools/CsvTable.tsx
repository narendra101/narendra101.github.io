import { useMemo, useState } from "react";
import { Plus, Sparkles, Trash2, X } from "lucide-react";
import { parseCsvText, rowsToCsv } from "./csv";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, PaneHeader, footerClass, textareaClass } from "./ToolControls";

const SAMPLE = `name,role,city
Narendra,Data Engineer,Bangalore
Ada,Mathematician,London
Grace,Admiral,New York
`;

const cellInput = "w-full min-w-[96px] rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 font-mono text-xs text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/30";

export function CsvTable() {
  const [text, setText] = useState("");
  const parsed = useMemo(() => parseCsvText(text), [text]);
  const rows = parsed.rows;
  const width = useMemo(() => rows.reduce((max, row) => Math.max(max, row.length), 0), [rows]);

  const padded = () => rows.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? ""));
  const commit = (next: string[][]) => setText(rowsToCsv(next));

  const setCell = (r: number, c: number, value: string) => {
    const next = padded();
    next[r][c] = value;
    commit(next);
  };

  const addRow = () => {
    if (!rows.length) return;
    commit([...padded(), Array.from({ length: width }, () => "")]);
  };

  const addColumn = () => {
    if (!rows.length) return;
    const next = padded().map((row, r) => [...row, r === 0 ? `column_${width + 1}` : ""]);
    commit(next);
  };

  const removeRow = (r: number) => commit(padded().filter((_, i) => i !== r));
  const removeColumn = (c: number) => {
    if (width <= 1) return;
    commit(padded().map((row) => row.filter((_, i) => i !== c)));
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => setText(SAMPLE)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setText("")} disabled={!text}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <ActionButton onClick={addRow} disabled={!rows.length} title="Add an empty row">
          <Plus className="h-3.5 w-3.5" /> Row
        </ActionButton>
        <ActionButton onClick={addColumn} disabled={!rows.length} title="Add an empty column">
          <Plus className="h-3.5 w-3.5" /> Column
        </ActionButton>
        <CopyButton text={rowsToCsv(rows)} label="Copy CSV" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="CSV input">
            <CopyIconButton text={text} title="Copy input" />
          </PaneHeader>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            spellCheck={false}
            aria-label="CSV input"
            placeholder="Paste CSV here with a header row, for example name,city"
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label={`Table · ${rows.length} ${rows.length === 1 ? "row" : "rows"} × ${width} ${width === 1 ? "column" : "columns"}`}>
            <CopyIconButton text={rowsToCsv(rows)} title="Copy CSV" />
          </PaneHeader>

          {parsed.error ? (
            <ErrorPanel message={parsed.error} />
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 md:h-96">
              {rows.length === 0 ? (
                <p className="p-4 font-mono text-xs text-white/25">The table appears here when you add CSV text.</p>
              ) : (
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      {Array.from({ length: width }, (_, c) => (
                        <th key={c} className="sticky top-0 z-10 border-b border-white/10 bg-[#0d1012] p-1.5 text-left">
                          <div className="flex items-center gap-1">
                            <input
                              value={rows[0][c] ?? ""}
                              onChange={(event) => setCell(0, c, event.target.value)}
                              aria-label={`Column ${c + 1} name`}
                              className={cellInput + " font-semibold text-white"}
                            />
                            {width > 1 && (
                              <button
                                type="button"
                                onClick={() => removeColumn(c)}
                                title="Remove this column"
                                aria-label={`Remove column ${c + 1}`}
                                className="rounded-md p-1 text-white/35 transition hover:bg-white/10 hover:text-rose-300"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                      <th className="sticky top-0 z-10 w-8 border-b border-white/10 bg-[#0d1012]" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(1).map((_, r) => (
                      <tr key={r} className="border-b border-white/[.06] last:border-b-0">
                        {Array.from({ length: width }, (_, c) => (
                          <td key={c} className="p-1.5">
                            <input
                              value={rows[r + 1][c] ?? ""}
                              onChange={(event) => setCell(r + 1, c, event.target.value)}
                              aria-label={`Row ${r + 2} column ${c + 1}`}
                              className={cellInput}
                            />
                          </td>
                        ))}
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeRow(r + 1)}
                            title="Remove this row"
                            aria-label={`Remove row ${r + 2}`}
                            className="rounded-md p-1 text-white/35 transition hover:bg-white/10 hover:text-rose-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>Changes in the table update the CSV text · Runs in your browser</p>
    </div>
  );
}
