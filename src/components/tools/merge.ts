import { diffLines } from "./diff";

export type MergeChoice = "left" | "right" | "both";

export type MergeBlock =
  | { type: "same"; lines: string[] }
  | { type: "change"; id: number; left: string[]; right: string[]; leftStart: number | null; rightStart: number | null };

export interface MergeResult {
  blocks: MergeBlock[];
  error: string | null;
}

export function mergeBlocks(leftText: string, rightText: string): MergeResult {
  const diff = diffLines(leftText, rightText);
  if (diff.error) return { blocks: [], error: diff.error };
  const blocks: MergeBlock[] = [];
  let current: MergeBlock | null = null;
  let nextId = 0;
  for (const row of diff.rows) {
    if (row.type === "same") {
      if (!current || current.type !== "same") {
        current = { type: "same", lines: [] };
        blocks.push(current);
      }
      current.lines.push(row.left);
    } else {
      if (!current || current.type !== "change") {
        current = { type: "change", id: nextId, left: [], right: [], leftStart: null, rightStart: null };
        nextId += 1;
        blocks.push(current);
      }
      if (row.type === "remove") {
        if (current.left.length === 0) current.leftStart = row.leftNumber;
        current.left.push(row.left);
      } else {
        if (current.right.length === 0) current.rightStart = row.rightNumber;
        current.right.push(row.right);
      }
    }
  }
  return { blocks, error: null };
}

export function mergeChangeCount(blocks: MergeBlock[]): number {
  return blocks.filter((block) => block.type === "change").length;
}

export function buildMerged(blocks: MergeBlock[], choices: Record<number, MergeChoice>): string {
  const out: string[] = [];
  for (const block of blocks) {
    if (block.type === "same") {
      out.push(...block.lines);
      continue;
    }
    const choice = choices[block.id] ?? "both";
    if (choice === "left" || choice === "both") out.push(...block.left);
    if (choice === "right" || choice === "both") out.push(...block.right);
  }
  return out.join("\n");
}
