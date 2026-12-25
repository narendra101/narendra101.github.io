export interface StrengthReport {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  entropy: number;
  crackTime: string;
  checks: { label: string; pass: boolean }[];
}

const COMMON = new Set([
  "password", "password1", "password123", "123456", "12345678", "123456789", "1234567890", "qwerty", "qwerty123",
  "abc123", "letmein", "admin", "welcome", "monkey", "dragon", "football", "iloveyou", "sunshine", "princess",
  "trustno1", "master", "login", "passw0rd", "p@ssw0rd", "qwertyuiop", "111111", "000000", "654321",
]);

const LABELS = ["Very weak", "Weak", "Fair", "Good", "Strong"];

function formatDuration(seconds: number): string {
  if (seconds < 1) return "almost instant";
  if (seconds < 60) return `${Math.round(seconds)} seconds`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hours`;
  if (seconds < 31557600) return `${Math.round(seconds / 86400)} days`;
  if (seconds < 3155760000) return `${Math.round(seconds / 31557600)} years`;
  return "more than 100 years";
}

export function checkPassword(password: string): StrengthReport {
  const length = password.length;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const hasWide = /[^\x00-\x7F]/.test(password);

  let pool = 0;
  if (hasLower) pool += 26;
  if (hasUpper) pool += 26;
  if (hasDigit) pool += 10;
  if (hasSymbol) pool += 33;
  if (hasWide) pool += 100;

  const entropy = length ? Math.round(length * Math.log2(Math.max(pool, 1))) : 0;
  const lower = password.toLowerCase();
  const isCommon = COMMON.has(lower) || COMMON.has(lower.replace(/[^a-z0-9]/g, ""));
  const hasSequence = /(012|123|234|345|456|567|678|789|890|abc|bcd|cde|def|qwe|wer|ert|asd|sdf|dfg|zxc)/i.test(password);
  const hasRepeat = /(.)\1{2,}/.test(password) || /(.{2,})\1+/.test(password);
  const uniqueRatio = length ? new Set(password).size / length : 0;

  let score: 0 | 1 | 2 | 3 | 4;
  if (!length || isCommon) {
    score = 0;
  } else {
    let points = 0;
    if (length >= 8) points++;
    if (length >= 12) points++;
    if (length >= 16) points++;
    if (hasLower && hasUpper) points++;
    if (hasDigit) points++;
    if (hasSymbol) points++;
    if (entropy >= 60) points++;
    if (entropy >= 80) points++;
    if (hasSequence) points -= 2;
    if (hasRepeat) points -= 1;
    if (uniqueRatio < 0.5) points -= 1;
    score = points <= 1 ? 0 : points <= 3 ? 1 : points <= 5 ? 2 : points <= 7 ? 3 : 4;
  }

  const guesses = Math.pow(2, Math.min(entropy, 120));
  const crackTime = length ? formatDuration(guesses / 2 / 1e10) : "—";

  const checks = [
    { label: "At least 8 characters", pass: length >= 8 },
    { label: "At least 12 characters", pass: length >= 12 },
    { label: "Upper and lower case letters", pass: hasLower && hasUpper },
    { label: "At least one number", pass: hasDigit },
    { label: "At least one symbol", pass: hasSymbol },
    { label: "Not a common password", pass: length > 0 && !isCommon },
    { label: "No simple sequence", pass: length > 0 && !hasSequence },
    { label: "No repeated pattern", pass: length > 0 && !hasRepeat },
  ];

  return { score, label: LABELS[score], entropy, crackTime, checks };
}
