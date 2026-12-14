const MONTHS_KK = [
  'қаңтар',
  'ақпан',
  'наурыз',
  'сәуір',
  'мамыр',
  'маусым',
  'шілде',
  'тамыз',
  'қыркүйек',
  'қазан',
  'қараша',
  'желтоқсан',
];

export const WEEKDAYS_KK = ['дс', 'сс', 'ср', 'бс', 'жм', 'сн', 'жк'];

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}

export function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Supabase RLS uses Asia/Qyzylorda dates for daily logs and weekly tasks. */
export function qyzylordaDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Qyzylorda',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function parseDateKeyUtc(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1));
}

export function addDays(dateKey: string, amount: number): string {
  const date = parseDateKeyUtc(dateKey);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseDateKeyUtc(b).getTime() - parseDateKeyUtc(a).getTime()) / 86400000);
}

export function startOfWeekKey(dateKey = localDateKey()): string {
  const date = parseDateKey(dateKey);
  const weekday = (date.getDay() + 6) % 7;
  return addDays(dateKey, -weekday);
}

export function formatDateKey(dateKey: string, withYear = false): string {
  const date = parseDateKey(dateKey);
  const base = `${date.getDate()} ${MONTHS_KK[date.getMonth()]}`;
  return withYear ? `${base} ${date.getFullYear()} ж.` : base;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${formatDateKey(localDateKey(date))}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function monthKey(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function monthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number);
  return `${MONTHS_KK[(month || 1) - 1]} ${year}`;
}

export function recentMonthKeys(count = 6): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = 0; i < count; i += 1) {
    keys.push(monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)));
  }
  return keys;
}

export function lastNDates(endKey: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(endKey, -(count - 1 - index)));
}

export function weekdayShort(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return WEEKDAYS_KK[(date.getDay() + 6) % 7];
}

export function timeGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Қайырлы таң';
  if (hour < 18) return 'Қайырлы күн';
  return 'Қайырлы кеш';
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return formatDateKey(localDateKey(date));
}
