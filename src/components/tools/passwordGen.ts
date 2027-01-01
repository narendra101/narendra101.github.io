export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  noLookalike: boolean;
}

const GROUPS: { key: "lower" | "upper" | "digits" | "symbols"; label: string; chars: string }[] = [
  { key: "lower", label: "Lowercase", chars: "abcdefghijklmnopqrstuvwxyz" },
  { key: "upper", label: "Uppercase", chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
  { key: "digits", label: "Numbers", chars: "0123456789" },
  { key: "symbols", label: "Symbols", chars: "!@#$%^&*()-_=+[]{}:,.?" },
];

const LOOKALIKE = new Set(["0", "O", "o", "1", "l", "I", "|", "`", "'", '"', ";", ":"]);

export const PASSWORD_GROUP_META = GROUPS.map((group) => ({ key: group.key, label: group.label }));

function randomIndex(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);
  return value % max;
}

export function passwordGroups(options: PasswordOptions): string[] {
  return GROUPS.filter((group) => options[group.key])
    .map((group) => Array.from(group.chars).filter((ch) => !options.noLookalike || !LOOKALIKE.has(ch)).join(""))
    .filter((chars) => chars.length > 0);
}

export function generatePassword(options: PasswordOptions): { value: string; error: string | null } {
  const groups = passwordGroups(options);
  if (groups.length === 0) return { value: "", error: "Pick at least one character group." };
  const length = Math.max(1, Math.floor(options.length));
  const all = groups.join("");
  const chars: string[] = [];
  for (const group of groups) {
    if (chars.length >= length) break;
    chars.push(group[randomIndex(group.length)]);
  }
  while (chars.length < length) chars.push(all[randomIndex(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return { value: chars.join(""), error: null };
}
