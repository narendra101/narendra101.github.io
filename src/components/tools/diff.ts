export interface DiffRow {
  type: "same" | "add" | "remove";
  left: string;
  right: string;
  leftNumber: number | null;
  rightNumber: number | null;
}

export interface DiffResult {
  rows: DiffRow[];
  added: number;
  removed: number;
  error: string | null;
}

const MAX_LINES = 1500;

export function diffLines(leftText: string, rightText: string): DiffResult {
  const left = leftText === "" ? [] : leftText.split(/\r?\n/);
  const right = rightText === "" ? [] : rightText.split(/\r?\n/);
  if (left.length > MAX_LINES || right.length > MAX_LINES) {
    return { rows: [], added: 0, removed: 0, error: `Too many lines. Keep each side under ${MAX_LINES} lines.` };
  }
  const n = left.length;
  const m = right.length;
  const dp: Uint32Array[] = [];
  for (let i = 0; i <= n; i++) dp.push(new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = left[i] === right[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  while (i < n && j < m) {
    if (left[i] === right[j]) {
      rows.push({ type: "same", left: left[i], right: right[j], leftNumber: i + 1, rightNumber: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: "remove", left: left[i], right: "", leftNumber: i + 1, rightNumber: null });
      removed++;
      i++;
    } else {
      rows.push({ type: "add", left: "", right: right[j], leftNumber: null, rightNumber: j + 1 });
      added++;
      j++;
    }
  }
  while (i < n) {
    rows.push({ type: "remove", left: left[i], right: "", leftNumber: i + 1, rightNumber: null });
    removed++;
    i++;
  }
  while (j < m) {
    rows.push({ type: "add", left: "", right: right[j], leftNumber: null, rightNumber: j + 1 });
    added++;
    j++;
  }
  return { rows, added, removed, error: null };
}

export function unifiedDiff(rows: DiffRow[]): string {
  if (rows.length === 0) return "";
  const lines = rows.map((row) => (row.type === "same" ? `  ${row.left}` : row.type === "remove" ? `- ${row.left}` : `+ ${row.right}`));
  return lines.join("\n") + "\n";
}
