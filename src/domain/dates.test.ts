import { describe, expect, it } from 'vitest';
import {
  addMonthsToDate,
  currentMonthKeyInSaoPaulo,
  daysInMonth,
  formatDateShort,
  formatMonthLabel,
  formatMonthShortLabel,
  isLeapYear,
  isValidIsoDate,
  isValidMonthKey,
  monthKeyFromDate,
  shiftMonthKey,
  todayIsoInSaoPaulo,
} from './dates';

describe('dates domain', () => {
  it('identifica anos bissextos e dias no mês corretamente', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2026)).toBe(false);

    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it('valida datas ISO e chaves de mês', () => {
    expect(isValidIsoDate('2026-12-22')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2026-00-10')).toBe(false);
    expect(isValidIsoDate('2026-04-31')).toBe(false);
    expect(isValidIsoDate('22/12/2026')).toBe(false);

    expect(isValidMonthKey('2026-01')).toBe(true);
    expect(isValidMonthKey('2026-12')).toBe(true);
    expect(isValidMonthKey('2026-00')).toBe(false);
    expect(isValidMonthKey('2026-13')).toBe(false);
    expect(isValidMonthKey('2026-1')).toBe(false);
  });

  it('calcula data atual e mês no fuso America/Sao_Paulo', () => {
    // 2026-12-23T01:30:00Z corresponde a 2026-12-22 22:30 em São Paulo (UTC-3)
    const utcInstant = new Date('2026-12-23T01:30:00.000Z');
    expect(todayIsoInSaoPaulo(utcInstant)).toBe('2026-12-22');
    expect(currentMonthKeyInSaoPaulo(utcInstant)).toBe('2026-12');
  });

  it('extrai e desloca chaves de mês atravessando viradas de ano', () => {
    expect(monthKeyFromDate('2026-12-22')).toBe('2026-12');
    expect(() => monthKeyFromDate('invalida')).toThrow();

    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01');
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12');
    expect(shiftMonthKey('2026-05', 0)).toBe('2026-05');
    expect(() => shiftMonthKey('2026-13', 1)).toThrow();
  });

  it('soma meses preservando o último dia válido do mês destino', () => {
    expect(addMonthsToDate('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsToDate('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsToDate('2026-01-31', 3)).toBe('2026-04-30');
    expect(addMonthsToDate('2026-11-15', 2)).toBe('2027-01-15');
    expect(() => addMonthsToDate('2026-02-30', 1)).toThrow();
  });

  it('formata mês por extenso, curto e data curta em pt-BR', () => {
    expect(formatMonthLabel('2026-03')).toBe('março de 2026');
    expect(formatMonthLabel('2026-12')).toBe('dezembro de 2026');
    expect(() => formatMonthLabel('2026-99')).toThrow();

    expect(formatMonthShortLabel('2026-03')).toBe('mar/26');
    expect(formatMonthShortLabel('2026-12')).toBe('dez/26');
    expect(() => formatMonthShortLabel('2026-99')).toThrow();

    expect(formatDateShort('2026-12-05')).toBe('05 dez');
    expect(formatDateShort('2026-01-31')).toBe('31 jan');
    expect(() => formatDateShort('invalid')).toThrow();
  });
});
