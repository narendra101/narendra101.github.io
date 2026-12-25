export interface CronParsed {
  minutes: Set<number>;
  hours: Set<number>;
  days: Set<number>;
  months: Set<number>;
  weekdays: Set<number>;
  minuteAll: boolean;
  hourAll: boolean;
  dayAll: boolean;
  monthAll: boolean;
  weekdayAll: boolean;
}

const NAMES: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
  SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6,
};

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function parseNumber(text: string): number | null {
  const upper = text.trim().toUpperCase();
  if (upper in NAMES) return NAMES[upper];
  const value = Number(upper);
  return Number.isInteger(value) ? value : null;
}

function parseField(value: string, min: number, max: number, sundaySeven = false): { values: Set<number>; error: string | null } {
  const values = new Set<number>();
  for (const part of value.split(",")) {
    if (!part) return { values, error: "There is an empty part in the list." };
    const [base, stepText] = part.split("/");
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step <= 0) return { values, error: `The step in "${part}" is not valid.` };
    let start = min;
    let end = max;
    if (base !== "*") {
      if (base.includes("-")) {
        const halves = base.split("-");
        const a = parseNumber(halves[0]);
        const b = parseNumber(halves[1]);
        if (a === null || b === null) return { values, error: `"${part}" is not valid.` };
        start = a;
        end = b;
      } else {
        const single = parseNumber(base);
        if (single === null) return { values, error: `"${part}" is not valid.` };
        start = single;
        end = stepText === undefined ? single : max;
      }
    }
    const top = sundaySeven ? 7 : max;
    if (start > end) return { values, error: `The range "${part}" starts after it ends.` };
    if (start < min || end > top) return { values, error: `"${part}" is outside ${min} to ${top}.` };
    for (let v = start; v <= end; v += step) values.add(sundaySeven && v === 7 ? 0 : v);
  }
  if (values.size === 0) return { values, error: "The field has no values." };
  return { values, error: null };
}

export function parseCron(expr: string): { cron: CronParsed | null; error: string | null } {
  const text = expr.trim();
  if (!text) return { cron: null, error: null };
  const parts = text.split(/\s+/);
  if (parts.length !== 5) return { cron: null, error: "A cron expression has 5 fields: minute hour day month weekday." };
  const specs: [string, number, number, boolean][] = [
    ["minute", 0, 59, false],
    ["hour", 0, 23, false],
    ["day", 1, 31, false],
    ["month", 1, 12, false],
    ["weekday", 0, 6, true],
  ];
  const sets: Set<number>[] = [];
  for (let i = 0; i < 5; i++) {
    const [label, min, max, sundaySeven] = specs[i];
    const result = parseField(parts[i], min, max, sundaySeven);
    if (result.error) return { cron: null, error: `The ${label} field: ${result.error}` };
    sets.push(result.values);
  }
  return {
    cron: {
      minutes: sets[0],
      hours: sets[1],
      days: sets[2],
      months: sets[3],
      weekdays: sets[4],
      minuteAll: parts[0] === "*",
      hourAll: parts[1] === "*",
      dayAll: parts[2] === "*",
      monthAll: parts[3] === "*",
      weekdayAll: parts[4] === "*",
    },
    error: null,
  };
}

function compress(values: Set<number>, fmt: (value: number) => string): string {
  const sorted = Array.from(values).sort((a, b) => a - b);
  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    if (j - i >= 2) {
      parts.push(`${fmt(sorted[i])} to ${fmt(sorted[j])}`);
    } else {
      for (let k = i; k <= j; k++) parts.push(fmt(sorted[k]));
    }
    i = j + 1;
  }
  return parts.join(", ");
}

export function describeCron(cron: CronParsed, raw: string): string {
  const tokens = raw.trim().split(/\s+/);
  const minuteToken = tokens[0] ?? "*";
  const hourToken = tokens[1] ?? "*";
  const minutes = Array.from(cron.minutes);
  const hours = Array.from(cron.hours);
  const pad = (value: number) => String(value).padStart(2, "0");
  const hourList = () => compress(cron.hours, (value) => pad(value));

  let time: string;
  const minuteStep = minuteToken.match(/^\*\/(\d+)$/);
  if (minuteToken === "*" && hourToken === "*") {
    time = "Every minute";
  } else if (minuteStep && hourToken === "*") {
    time = `Every ${minuteStep[1]} minutes`;
  } else if (minuteStep) {
    time = `Every ${minuteStep[1]} minutes during hours ${hourList()}`;
  } else if (minuteToken === "*") {
    time = `Every minute during hours ${hourList()}`;
  } else if (minutes.length === 1 && hours.length === 1) {
    time = `At ${pad(hours[0])}:${pad(minutes[0])}`;
  } else if (minutes.length === 1) {
    time = `At minute ${minutes[0]} past hours ${hourList()}`;
  } else if (hours.length === 1) {
    time = `At minutes ${compress(cron.minutes, String)} past hour ${pad(hours[0])}`;
  } else {
    time = `At minutes ${compress(cron.minutes, String)} past hours ${hourList()}`;
  }

  let day: string;
  const dayList = compress(cron.days, String);
  const weekdayList = compress(cron.weekdays, (value) => DAY_NAMES[value]);
  if (cron.dayAll && cron.weekdayAll) day = "every day";
  else if (!cron.dayAll && cron.weekdayAll) day = `on day ${dayList} of the month`;
  else if (cron.dayAll && !cron.weekdayAll) day = `on ${weekdayList}`;
  else day = `on day ${dayList} of the month or on ${weekdayList} (when both are set, either one can match)`;

  let sentence = `${time}, ${day}`;
  if (!cron.monthAll) sentence += ` in ${compress(cron.months, (value) => MONTH_NAMES[value - 1])}`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
}

export function nextRuns(cron: CronParsed, from: Date, count = 5): Date[] {
  const results: Date[] = [];
  const cursor = new Date(from.getTime());
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);
  const limit = 366 * 24 * 60 * 4;
  for (let i = 0; i < limit && results.length < count; i++) {
    if (
      cron.months.has(cursor.getMonth() + 1) &&
      cron.hours.has(cursor.getHours()) &&
      cron.minutes.has(cursor.getMinutes())
    ) {
      const dayOk = cron.days.has(cursor.getDate());
      const weekdayOk = cron.weekdays.has(cursor.getDay());
      const dayMatch = cron.dayAll && cron.weekdayAll
        ? true
        : cron.dayAll
          ? weekdayOk
          : cron.weekdayAll
            ? dayOk
            : dayOk || weekdayOk;
      if (dayMatch) results.push(new Date(cursor.getTime()));
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  return results;
}
