export const APP_TIMEZONE = 'America/Sao_Paulo';

const MONTH_NAMES_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

const MONTH_SHORT_PT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_KEY_RE = /^(\d{4})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  const maxDay = daysInMonth(year, month);
  return day >= 1 && day <= maxDay;
}

export function isValidMonthKey(value: string): boolean {
  const match = MONTH_KEY_RE.exec(value);
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

/**
 * Retorna a data civil atual (YYYY-MM-DD) no fuso America/Sao_Paulo.
 */
export function todayIsoInSaoPaulo(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error('Não foi possível determinar a data atual.');
  }
  return `${year}-${month}-${day}`;
}

export function currentMonthKeyInSaoPaulo(now: Date = new Date()): string {
  return todayIsoInSaoPaulo(now).slice(0, 7);
}

export function monthKeyFromDate(dateIso: string): string {
  if (!isValidIsoDate(dateIso)) {
    throw new Error('Data inválida.');
  }
  return dateIso.slice(0, 7);
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  if (!isValidMonthKey(monthKey)) {
    throw new Error('Mês inválido.');
  }
  const [yearStr, monthStr] = monthKey.split('-');
  const totalMonths = Number(yearStr) * 12 + (Number(monthStr) - 1) + deltaMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return `${String(targetYear).padStart(4, '0')}-${pad2(targetMonth)}`;
}

/**
 * Soma meses a uma data civil YYYY-MM-DD preservando o último dia válido do mês destino
 * (ex.: 2026-01-31 + 1 mês -> 2026-02-28).
 */
export function addMonthsToDate(dateIso: string, deltaMonths: number): string {
  if (!isValidIsoDate(dateIso)) {
    throw new Error('Data inválida.');
  }
  const [yearStr, monthStr, dayStr] = dateIso.split('-');
  const targetMonthKey = shiftMonthKey(`${yearStr}-${monthStr}`, deltaMonths);
  const [targetYearStr, targetMonthStr] = targetMonthKey.split('-');
  const targetYear = Number(targetYearStr);
  const targetMonth = Number(targetMonthStr);
  const clampedDay = Math.min(Number(dayStr), daysInMonth(targetYear, targetMonth));
  return `${targetMonthKey}-${pad2(clampedDay)}`;
}

export function formatMonthLabel(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) {
    throw new Error('Mês inválido.');
  }
  const [yearStr, monthStr] = monthKey.split('-');
  const monthName = MONTH_NAMES_PT[Number(monthStr) - 1];
  return `${monthName} de ${yearStr}`;
}

export function formatMonthShortLabel(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) {
    throw new Error('Mês inválido.');
  }
  const [yearStr, monthStr] = monthKey.split('-');
  const monthShort = MONTH_SHORT_PT[Number(monthStr) - 1];
  const shortYear = (yearStr ?? '').slice(-2);
  return `${monthShort}/${shortYear}`;
}

export function formatDateShort(dateIso: string): string {
  if (!isValidIsoDate(dateIso)) {
    throw new Error('Data inválida.');
  }
  const [, monthStr, dayStr] = dateIso.split('-');
  const monthShort = MONTH_SHORT_PT[Number(monthStr) - 1];
  return `${dayStr} ${monthShort}`;
}
