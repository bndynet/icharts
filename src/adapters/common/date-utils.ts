/**
 * Format a Date using dayjs/Moment.js-compatible tokens:
 * YYYY, MM, DD, HH, mm, ss
 */
export function formatDateByPattern(date: Date, pattern: string): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return pattern
    .replace('YYYY', String(date.getFullYear()))
    .replace('YY', String(date.getFullYear()).slice(-2))
    .replace('MM', pad(date.getMonth() + 1))
    .replace('DD', pad(date.getDate()))
    .replace('HH', pad(date.getHours()))
    .replace('mm', pad(date.getMinutes()))
    .replace('ss', pad(date.getSeconds()));
}

// Date-only and timezone-less strings follow ECharts' local time convention.
const DATE_STRING_RE =
  /^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2})(?:[T ](\d{1,2})(?::(\d{2})(?::(\d{2})(?:[.,](\d+))?)?)?(Z|[+-]\d{2}:?\d{2})?)?)?$/i;

export function isTimeString(value: string): boolean {
  return DATE_STRING_RE.test(value.trim());
}

/** Normalize supported time coordinates to ECharts' millisecond timestamps. */
export function normalizeTimeValue(value: string | number): string | number {
  if (typeof value === 'number') {
    // A ten-digit magnitude denotes Unix seconds under the time-axis convention.
    const magnitude = Math.abs(value);
    return magnitude >= 1e9 && magnitude < 1e10 ? value * 1000 : value;
  }

  // Keep passing through other values supplied by JavaScript callers.
  if (typeof value !== 'string') return value;

  const match = DATE_STRING_RE.exec(value.trim());
  // Leave ECharts sentinel values such as "dataMin" and "dataMax" intact.
  if (!match) return value;

  const [, year, month, day = '1', hour = '0', minute = '0', second = '0', fraction = '', zone] = match;
  const milliseconds = Number(fraction.padEnd(3, '0').slice(0, 3));
  const date = new Date(0);
  if (!zone) {
    date.setFullYear(Number(year), Number(month) - 1, Number(day));
    date.setHours(Number(hour), Number(minute), Number(second), milliseconds);
    return date.getTime();
  }

  date.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  date.setUTCHours(Number(hour), Number(minute), Number(second), milliseconds);
  if (zone.toUpperCase() === 'Z') return date.getTime();

  const offset = zone.slice(1).replace(':', '');
  const offsetMinutes = Number(offset.slice(0, 2)) * 60 + Number(offset.slice(2));
  const offsetMs = (zone[0] === '+' ? 1 : -1) * offsetMinutes * 60_000;
  return date.getTime() - offsetMs;
}
