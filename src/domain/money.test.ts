import { describe, expect, it } from 'vitest';
import {
  assertPositiveCents,
  formatCentsToBrl,
  formatCentsToInputValue,
  formatInstallmentPreview,
  parseBrlToCents,
  splitIntoInstallments,
} from './money';

describe('money domain helpers (bigint cents)', () => {
  describe('parseBrlToCents', () => {
    it('parses Brazilian currency strings with thousands and decimals', () => {
      expect(parseBrlToCents('1.234,56')).toBe(123456n);
      expect(parseBrlToCents('R$ 1.234,56')).toBe(123456n);
      expect(parseBrlToCents('0,05')).toBe(5n);
      expect(parseBrlToCents('42,5')).toBe(4250n);
      expect(parseBrlToCents('100')).toBe(10000n);
      expect(parseBrlToCents('1.000')).toBe(100000n);
    });

    it('parses simple dot-decimal and signed values', () => {
      expect(parseBrlToCents('1234.56')).toBe(123456n);
      expect(parseBrlToCents('-50,25')).toBe(-5025n);
      expect(parseBrlToCents('+10,00')).toBe(1000n);
      expect(parseBrlToCents('-0,00')).toBe(0n);
    });

    it('rejects invalid monetary inputs', () => {
      expect(() => parseBrlToCents('')).toThrow();
      expect(() => parseBrlToCents('   ')).toThrow();
      expect(() => parseBrlToCents('-')).toThrow();
      expect(() => parseBrlToCents('abc')).toThrow();
      expect(() => parseBrlToCents('10,123')).toThrow();
      expect(() => parseBrlToCents('10,20,30')).toThrow();
      expect(() => parseBrlToCents('1.23,45')).toThrow();
      expect(() => parseBrlToCents(',50')).toThrow();
    });
  });

  describe('formatCentsToBrl', () => {
    it('formats positive, zero and negative cents accurately', () => {
      expect(formatCentsToBrl(0n)).toBe('R$ 0,00');
      expect(formatCentsToBrl(5n)).toBe('R$ 0,05');
      expect(formatCentsToBrl(123456n)).toBe('R$ 1.234,56');
      expect(formatCentsToBrl(100000000n)).toBe('R$ 1.000.000,00');
      expect(formatCentsToBrl(-5025n)).toBe('-R$ 50,25');
    });
  });

  describe('assertPositiveCents', () => {
    it('returns value when greater than zero', () => {
      expect(assertPositiveCents(1n)).toBe(1n);
    });

    it('throws when value is zero or negative', () => {
      expect(() => assertPositiveCents(0n)).toThrow();
      expect(() => assertPositiveCents(-100n)).toThrow();
    });
  });

  describe('formatCentsToInputValue', () => {
    it('formats cents for BRL input fields', () => {
      expect(formatCentsToInputValue(0n)).toBe('0,00');
      expect(formatCentsToInputValue(5n)).toBe('0,05');
      expect(formatCentsToInputValue(123456n)).toBe('1234,56');
      expect(formatCentsToInputValue(-5025n)).toBe('-50,25');
    });
  });

  describe('splitIntoInstallments', () => {
    it('divides exact values equally', () => {
      expect(splitIntoInstallments(9000n, 3)).toEqual([3000n, 3000n, 3000n]);
      expect(splitIntoInstallments(5000n, 1)).toEqual([5000n]);
    });

    it('adds remainder cents to the first installment preserving exact sum', () => {
      const parts3 = splitIntoInstallments(10000n, 3);
      expect(parts3).toEqual([3334n, 3333n, 3333n]);
      expect(parts3.reduce((acc, v) => acc + v, 0n)).toBe(10000n);

      const parts6 = splitIntoInstallments(10000n, 6);
      expect(parts6).toEqual([1670n, 1666n, 1666n, 1666n, 1666n, 1666n]);
      expect(parts6.reduce((acc, v) => acc + v, 0n)).toBe(10000n);
    });

    it('rejects invalid installment counts or amounts smaller than count', () => {
      expect(() => splitIntoInstallments(1000n, 0)).toThrow();
      expect(() => splitIntoInstallments(1000n, 49)).toThrow();
      expect(() => splitIntoInstallments(1000n, 2.5)).toThrow();
      expect(() => splitIntoInstallments(2n, 3)).toThrow();
      expect(() => splitIntoInstallments(0n, 1)).toThrow();
    });
  });

  describe('formatInstallmentPreview', () => {
    it('formats single, exact and remainder installment previews', () => {
      expect(formatInstallmentPreview(5000n, 1)).toBe('À vista: R$ 50,00');
      expect(formatInstallmentPreview(9000n, 3)).toBe('3x de R$ 30,00');
      expect(formatInstallmentPreview(10000n, 3)).toBe(
        '1ª de R$ 33,34 + 2x de R$ 33,33',
      );
    });
  });
});
