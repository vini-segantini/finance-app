import { describe, expect, it } from 'vitest';
import {
  assertPositiveCents,
  formatCentsToBrl,
  parseBrlToCents,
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
});
